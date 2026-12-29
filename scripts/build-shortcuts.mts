/**
 * Makes the shortcut files that the website offers for download, one per
 * design, in public/shortcuts. Run it on a Mac after adding or renaming a
 * design: `pnpm build-shortcuts`.
 *
 * Phones only accept signed files, and Apple's signing tool is part of macOS.
 * It sends each file to Apple to be checked, so nothing private belongs here.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SITE = "https://tz-aware-lifecal.vercel.app";
const OUTPUT = join(import.meta.dirname, "../public/shortcuts");

/**
 * iOS names a shortcut after its file, so the files carry the design's name.
 * Some designs follow the hour. The others only change with the date.
 */
const DESIGNS = [
  { id: "live", name: "Live sky", hourly: true },
  { id: "window", name: "Window seat", hourly: true },
  { id: "countdown", name: "Countdown", hourly: false },
  { id: "horizon", name: "Long day", hourly: false },
  { id: "moon", name: "Moonlight", hourly: false },
  { id: "classic", name: "Dots", hourly: false },
];

/** How Shortcuts stores "every day". An hourly rule is reset to this by iOS. */
const EVERY_DAY = { frequency: 3, interval: 1 };

/**
 * One daily time for each hour, from 6 am so that the waking hours are at the
 * top of the list and the night can be left switched off.
 */
const HOURS = Array.from({ length: 24 }, (_, index) => (index + 6) % 24);

/** The character that marks where a variable goes in a piece of text. */
const SLOT = "\uFFFC";

/** The same id on every build, so a rebuild without changes is the same file. */
function uuid(name: string) {
  const hex = createHash("sha256").update(name).digest("hex").toUpperCase();
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

function action(name: string, parameters: object) {
  return {
    WFWorkflowActionIdentifier: `is.workflow.actions.${name}`,
    WFWorkflowActionParameters: parameters,
  };
}

function output(name: string, id: string, property?: string) {
  return {
    Type: "ActionOutput",
    OutputName: name,
    OutputUUID: id,
    ...(property && {
      Aggrandizements: [
        {
          Type: "WFPropertyVariableAggrandizement",
          PropertyName: property,
        },
      ],
    }),
  };
}

/** Text with variables in it: `text("lat=", latitude, "&lon=", longitude)`. */
function text(...parts: (string | object)[]) {
  const attachmentsByRange: Record<string, object> = {};
  let string = "";
  for (const part of parts) {
    if (typeof part === "string") {
      string += part;
    } else {
      attachmentsByRange[`{${string.length}, 1}`] = part;
      string += SLOT;
    }
  }
  return {
    Value: { string, attachmentsByRange },
    WFSerializationType: "WFTextTokenString",
  };
}

function shortcut({ id, hourly }: (typeof DESIGNS)[number]) {
  const ids = {
    location: uuid(`${id} location`),
    width: uuid(`${id} width`),
    height: uuid(`${id} height`),
    picture: uuid(`${id} picture`),
  };
  const timezone = {
    Type: "CurrentDate",
    Aggrandizements: [
      {
        Type: "WFDateFormatVariableAggrandizement",
        WFDateFormatStyle: "Custom",
        WFDateFormat: "VV",
      },
    ],
  };

  const actions = [
    ...(hourly
      ? [
          action("getcurrentlocation", {
            UUID: ids.location,
            Accuracy: "ThreeKilometers",
          }),
        ]
      : []),
    action("getdevicedetails", {
      UUID: ids.width,
      WFDeviceDetail: "Screen Width",
    }),
    action("getdevicedetails", {
      UUID: ids.height,
      WFDeviceDetail: "Screen Height",
    }),
    action("downloadurl", {
      UUID: ids.picture,
      WFURL: text(
        `${SITE}/api/days?design=${id}&screen=`,
        output("Screen Width", ids.width),
        "x",
        output("Screen Height", ids.height),
        "&tz=",
        timezone,
        ...(hourly
          ? [
              "&lat=",
              output("Current Location", ids.location, "Latitude"),
              "&lon=",
              output("Current Location", ids.location, "Longitude"),
            ]
          : []),
      ),
    }),
    action("wallpaper.set", {
      WFInput: {
        Value: output("Contents of URL", ids.picture),
        WFSerializationType: "WFTextTokenAttachment",
      },
      WFWallpaperLocation: ["Lock Screen"],
      // Either of these being on stops an unattended run or crops the picture.
      WFWallpaperShowPreview: false,
      WFWallpaperSmartCrop: false,
      WFWallpaperPerspectiveZoom: false,
    }),
  ];

  return {
    WFWorkflowMinimumClientVersion: 900,
    WFWorkflowMinimumClientVersionString: "900",
    WFWorkflowClientVersion: "5114.0.6.204",
    WFWorkflowIcon: {
      WFWorkflowIconGlyphNumber: 61440,
      WFWorkflowIconStartColor: 463140863,
    },
    WFWorkflowTypes: [],
    WFWorkflowInputContentItemClasses: [],
    WFWorkflowOutputContentItemClasses: [],
    WFWorkflowHasOutputFallback: false,
    WFWorkflowHasShortcutInputVariables: false,
    WFWorkflowIsDisabledOnLockScreen: false,
    // Wallpapers belong to one phone, so each person picks theirs when adding.
    WFWorkflowImportQuestions: [
      {
        ActionIndex: actions.length - 1,
        Category: "Parameter",
        ParameterKey: "WFSelectedPoster",
        Text: "Which wallpaper should this update? Pick one made from a photo.",
      },
    ],
    // iOS adds these switched off. Only the owner of the phone can turn one on.
    WFWorkflowTriggers: (hourly ? HOURS : [0]).map((hour) => ({
      WFTriggerIdentifier: "WFTimeOfDayTrigger",
      WFTriggerUUID: uuid(`${id} trigger ${hour}`),
      WFTriggerSerializedParameters: {
        WFTimeEvent: "time",
        WFTimeComponents: { hour, minute: 1 },
        WFRecurrence: EVERY_DAY,
      },
    })),
    WFWorkflowActions: actions,
  };
}

const work = mkdtempSync(join(tmpdir(), "lifecal-shortcuts-"));
mkdirSync(OUTPUT, { recursive: true });
try {
  for (const design of DESIGNS) {
    const plain = join(work, `${design.id}.shortcut`);
    writeFileSync(plain, JSON.stringify(shortcut(design)));
    execFileSync("plutil", ["-convert", "binary1", plain]);
    execFileSync("shortcuts", [
      "sign",
      "--mode",
      "anyone",
      "--input",
      plain,
      "--output",
      join(OUTPUT, `${design.name}.shortcut`),
    ]);
    console.log(
      `${design.name}: ${design.hourly ? HOURS.length : 1} times a day`,
    );
  }
} finally {
  rmSync(work, { recursive: true });
}

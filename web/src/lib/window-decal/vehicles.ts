/**
 * Representative vehicle glass for the window decal designer.
 *
 * EDIT THIS FILE to change sizes or outlines. Every measurement is an
 * approximate real-world glass opening, in inches, for a typical vehicle in
 * that class. These are not year/make/model measurements.
 *
 * Outline points are normalized to the glass bounding box:
 * (0, 0) is the top-left and (1, 1) is the bottom-right.
 * The box itself is `widthIn` × `heightIn`. Placement math uses that box.
 * Passenger-side outlines are mirrored from the matching driver-side shape.
 */

export type WindowPoint = {
  /** 0 at the left edge of the glass box, 1 at the right edge. */
  x: number;
  /** 0 at the top edge of the glass box, 1 at the bottom edge. */
  y: number;
};

export type VehicleWindow = {
  id: string;
  label: string;
  /** Approximate glass width in inches. */
  widthIn: number;
  /** Approximate glass height in inches. */
  heightIn: number;
  outline: readonly WindowPoint[];
  /** Optional production note shown next to this opening. */
  note?: string;
};

export type VehicleDefinition = {
  id: string;
  label: string;
  /** Which real-world class the inches approximate. */
  classHint: string;
  windows: readonly VehicleWindow[];
};

export const WINDOW_MEASUREMENT_NOTE =
  "Sizes are approximate glass openings for a typical vehicle in this class, in inches. They are not measurements of a specific year, make, or model. Confirm them on the vehicle before production. Offsets are measured from the rectangular opening (width × height), and the outline is the representative glass shape inside that opening.";

function mirrorX(points: readonly WindowPoint[]): WindowPoint[] {
  return [...points].reverse().map((point) => ({
    x: Math.round((1 - point.x) * 1000) / 1000,
    y: point.y,
  }));
}

const SEDAN_WINDSHIELD: readonly WindowPoint[] = [
  { x: 0.07, y: 0.08 },
  { x: 0.5, y: 0.0 },
  { x: 0.93, y: 0.08 },
  { x: 0.99, y: 0.96 },
  { x: 0.01, y: 0.96 },
];

const SEDAN_REAR: readonly WindowPoint[] = [
  { x: 0.14, y: 0.1 },
  { x: 0.86, y: 0.1 },
  { x: 0.98, y: 0.94 },
  { x: 0.02, y: 0.94 },
];

/** Driver side, front of the car on the left. */
const SEDAN_FRONT_DOOR: readonly WindowPoint[] = [
  { x: 0.05, y: 0.28 },
  { x: 0.2, y: 0.08 },
  { x: 0.96, y: 0.06 },
  { x: 0.98, y: 0.9 },
  { x: 0.04, y: 0.94 },
];

const SEDAN_REAR_DOOR: readonly WindowPoint[] = [
  { x: 0.06, y: 0.1 },
  { x: 0.74, y: 0.08 },
  { x: 0.96, y: 0.36 },
  { x: 0.98, y: 0.92 },
  { x: 0.04, y: 0.94 },
];

const SUV_WINDSHIELD: readonly WindowPoint[] = [
  { x: 0.04, y: 0.05 },
  { x: 0.96, y: 0.05 },
  { x: 0.99, y: 0.96 },
  { x: 0.01, y: 0.96 },
];

const SUV_REAR: readonly WindowPoint[] = [
  { x: 0.07, y: 0.04 },
  { x: 0.93, y: 0.04 },
  { x: 0.98, y: 0.96 },
  { x: 0.02, y: 0.96 },
];

const SUV_FRONT_DOOR: readonly WindowPoint[] = [
  { x: 0.04, y: 0.16 },
  { x: 0.16, y: 0.05 },
  { x: 0.96, y: 0.06 },
  { x: 0.98, y: 0.92 },
  { x: 0.03, y: 0.95 },
];

const SUV_REAR_DOOR: readonly WindowPoint[] = [
  { x: 0.05, y: 0.08 },
  { x: 0.82, y: 0.06 },
  { x: 0.97, y: 0.22 },
  { x: 0.98, y: 0.92 },
  { x: 0.03, y: 0.95 },
];

const PICKUP_WINDSHIELD: readonly WindowPoint[] = [
  { x: 0.05, y: 0.08 },
  { x: 0.5, y: 0.0 },
  { x: 0.95, y: 0.08 },
  { x: 0.99, y: 0.96 },
  { x: 0.01, y: 0.96 },
];

const PICKUP_REAR: readonly WindowPoint[] = [
  { x: 0.02, y: 0.12 },
  { x: 0.98, y: 0.12 },
  { x: 0.98, y: 0.9 },
  { x: 0.02, y: 0.9 },
];

const PICKUP_FRONT_DOOR: readonly WindowPoint[] = [
  { x: 0.04, y: 0.14 },
  { x: 0.14, y: 0.05 },
  { x: 0.96, y: 0.06 },
  { x: 0.98, y: 0.92 },
  { x: 0.03, y: 0.95 },
];

const PICKUP_REAR_DOOR: readonly WindowPoint[] = [
  { x: 0.05, y: 0.1 },
  { x: 0.88, y: 0.08 },
  { x: 0.97, y: 0.2 },
  { x: 0.98, y: 0.92 },
  { x: 0.03, y: 0.95 },
];

const HATCH_WINDSHIELD: readonly WindowPoint[] = [
  { x: 0.08, y: 0.1 },
  { x: 0.5, y: 0.0 },
  { x: 0.92, y: 0.1 },
  { x: 0.99, y: 0.96 },
  { x: 0.01, y: 0.96 },
];

const HATCH_REAR: readonly WindowPoint[] = [
  { x: 0.16, y: 0.02 },
  { x: 0.84, y: 0.02 },
  { x: 0.98, y: 0.96 },
  { x: 0.02, y: 0.96 },
];

const HATCH_FRONT_DOOR: readonly WindowPoint[] = [
  { x: 0.05, y: 0.26 },
  { x: 0.22, y: 0.08 },
  { x: 0.96, y: 0.07 },
  { x: 0.98, y: 0.9 },
  { x: 0.04, y: 0.94 },
];

const HATCH_QUARTER: readonly WindowPoint[] = [
  { x: 0.08, y: 0.16 },
  { x: 0.62, y: 0.08 },
  { x: 0.96, y: 0.42 },
  { x: 0.96, y: 0.9 },
  { x: 0.06, y: 0.94 },
];

const VAN_WINDSHIELD: readonly WindowPoint[] = [
  { x: 0.03, y: 0.06 },
  { x: 0.97, y: 0.06 },
  { x: 0.99, y: 0.96 },
  { x: 0.01, y: 0.96 },
];

const VAN_REAR: readonly WindowPoint[] = [
  { x: 0.04, y: 0.04 },
  { x: 0.96, y: 0.04 },
  { x: 0.98, y: 0.96 },
  { x: 0.02, y: 0.96 },
];

const VAN_FRONT_DOOR: readonly WindowPoint[] = [
  { x: 0.06, y: 0.08 },
  { x: 0.94, y: 0.06 },
  { x: 0.97, y: 0.94 },
  { x: 0.04, y: 0.96 },
];

const VAN_SIDE: readonly WindowPoint[] = [
  { x: 0.02, y: 0.08 },
  { x: 0.98, y: 0.08 },
  { x: 0.98, y: 0.94 },
  { x: 0.02, y: 0.94 },
];

export const VEHICLES: readonly VehicleDefinition[] = [
  {
    id: "sedan",
    label: "Sedan",
    classHint: "Midsize sedan (Camry / Accord class)",
    windows: [
      {
        id: "windshield",
        label: "Front windshield",
        widthIn: 58,
        heightIn: 30,
        outline: SEDAN_WINDSHIELD,
      },
      {
        id: "rear",
        label: "Rear window",
        widthIn: 48,
        heightIn: 18,
        outline: SEDAN_REAR,
      },
      {
        id: "driver",
        label: "Driver front window",
        widthIn: 32,
        heightIn: 16.5,
        outline: SEDAN_FRONT_DOOR,
      },
      {
        id: "passenger",
        label: "Passenger front window",
        widthIn: 32,
        heightIn: 16.5,
        outline: mirrorX(SEDAN_FRONT_DOOR),
      },
      {
        id: "driver-rear",
        label: "Driver rear window",
        widthIn: 28,
        heightIn: 16,
        outline: SEDAN_REAR_DOOR,
      },
      {
        id: "passenger-rear",
        label: "Passenger rear window",
        widthIn: 28,
        heightIn: 16,
        outline: mirrorX(SEDAN_REAR_DOOR),
      },
    ],
  },
  {
    id: "suv",
    label: "SUV",
    classHint: "Compact crossover (RAV4 / CR-V class)",
    windows: [
      {
        id: "windshield",
        label: "Front windshield",
        widthIn: 56,
        heightIn: 33,
        outline: SUV_WINDSHIELD,
      },
      {
        id: "rear",
        label: "Rear window",
        widthIn: 46,
        heightIn: 26,
        outline: SUV_REAR,
      },
      {
        id: "driver",
        label: "Driver front window",
        widthIn: 34,
        heightIn: 18.5,
        outline: SUV_FRONT_DOOR,
      },
      {
        id: "passenger",
        label: "Passenger front window",
        widthIn: 34,
        heightIn: 18.5,
        outline: mirrorX(SUV_FRONT_DOOR),
      },
      {
        id: "driver-rear",
        label: "Driver rear window",
        widthIn: 36,
        heightIn: 18,
        outline: SUV_REAR_DOOR,
      },
      {
        id: "passenger-rear",
        label: "Passenger rear window",
        widthIn: 36,
        heightIn: 18,
        outline: mirrorX(SUV_REAR_DOOR),
      },
    ],
  },
  {
    id: "pickup",
    label: "Pickup truck",
    classHint: "Full-size crew cab (F-150 / Silverado class)",
    windows: [
      {
        id: "windshield",
        label: "Front windshield",
        widthIn: 62,
        heightIn: 29,
        outline: PICKUP_WINDSHIELD,
      },
      {
        id: "rear",
        label: "Rear window",
        widthIn: 60,
        heightIn: 17,
        outline: PICKUP_REAR,
        note: "Full back-glass opening. A slider bar, when the truck has one, is not drawn.",
      },
      {
        id: "driver",
        label: "Driver front window",
        widthIn: 30,
        heightIn: 18,
        outline: PICKUP_FRONT_DOOR,
      },
      {
        id: "passenger",
        label: "Passenger front window",
        widthIn: 30,
        heightIn: 18,
        outline: mirrorX(PICKUP_FRONT_DOOR),
      },
      {
        id: "driver-rear",
        label: "Driver rear window",
        widthIn: 28,
        heightIn: 17,
        outline: PICKUP_REAR_DOOR,
      },
      {
        id: "passenger-rear",
        label: "Passenger rear window",
        widthIn: 28,
        heightIn: 17,
        outline: mirrorX(PICKUP_REAR_DOOR),
      },
    ],
  },
  {
    id: "hatchback",
    label: "Hatchback",
    classHint: "Compact hatchback (Civic hatch / Golf class)",
    windows: [
      {
        id: "windshield",
        label: "Front windshield",
        widthIn: 54,
        heightIn: 28,
        outline: HATCH_WINDSHIELD,
      },
      {
        id: "rear",
        label: "Rear window",
        widthIn: 42,
        heightIn: 28,
        outline: HATCH_REAR,
      },
      {
        id: "driver",
        label: "Driver front window",
        widthIn: 30,
        heightIn: 15.5,
        outline: HATCH_FRONT_DOOR,
      },
      {
        id: "passenger",
        label: "Passenger front window",
        widthIn: 30,
        heightIn: 15.5,
        outline: mirrorX(HATCH_FRONT_DOOR),
      },
      {
        id: "driver-rear",
        label: "Driver rear quarter",
        widthIn: 22,
        heightIn: 14,
        outline: HATCH_QUARTER,
      },
      {
        id: "passenger-rear",
        label: "Passenger rear quarter",
        widthIn: 22,
        heightIn: 14,
        outline: mirrorX(HATCH_QUARTER),
      },
    ],
  },
  {
    id: "van",
    label: "Van",
    classHint: "Full-size van (Transit / Sprinter class)",
    windows: [
      {
        id: "windshield",
        label: "Front windshield",
        widthIn: 68,
        heightIn: 36,
        outline: VAN_WINDSHIELD,
      },
      {
        id: "rear",
        label: "Rear window",
        widthIn: 56,
        heightIn: 32,
        outline: VAN_REAR,
      },
      {
        id: "driver",
        label: "Driver front window",
        widthIn: 30,
        heightIn: 24,
        outline: VAN_FRONT_DOOR,
      },
      {
        id: "passenger",
        label: "Passenger front window",
        widthIn: 30,
        heightIn: 24,
        outline: mirrorX(VAN_FRONT_DOOR),
      },
      {
        id: "driver-side",
        label: "Driver side window",
        widthIn: 52,
        heightIn: 26,
        outline: VAN_SIDE,
        note: "Representative side glass for a long wheelbase. Cargo-van glass varies widely.",
      },
      {
        id: "passenger-side",
        label: "Passenger side window",
        widthIn: 52,
        heightIn: 26,
        outline: mirrorX(VAN_SIDE),
        note: "Representative side glass for a long wheelbase. Cargo-van glass varies widely.",
      },
    ],
  },
];

export function getVehicle(id: string): VehicleDefinition | undefined {
  return VEHICLES.find((vehicle) => vehicle.id === id);
}

export function getVehicleWindow(
  vehicle: VehicleDefinition,
  windowId: string,
): VehicleWindow | undefined {
  return vehicle.windows.find((entry) => entry.id === windowId);
}

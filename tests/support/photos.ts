type Picked = { uri: string; mimeType?: string };

/** Stands in for the phone's pictures and its camera. */
export const photos = {
  /** What the person picks or takes. Nothing means that they went back. */
  toPick: [] as Picked[],
  camera: { granted: true, canAskAgain: true },
  /** What the phone's own list of pictures was opened with. */
  asked: [] as object[],
  /** The size each photo was read at most, and what it was saved as. */
  prepared: [] as object[],
  /** What each photo waits for before it is ready. */
  until: Promise.resolve(),
  reset() {
    this.toPick = [];
    this.camera = { granted: true, canAskAgain: true };
    this.asked = [];
    this.prepared = [];
    this.until = Promise.resolve();
  },
};

const pick = async (options: object) => {
  photos.asked.push(options);
  return photos.toPick.length
    ? { canceled: false, assets: photos.toPick }
    : { canceled: true, assets: null };
};

export const pickerMock = {
  launchImageLibraryAsync: pick,
  launchCameraAsync: pick,
  requestCameraPermissionsAsync: async () => photos.camera,
};

export const manipulatorMock = {
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: {
    manipulate: (uri: string, limits: object) => ({
      release: () => undefined,
      renderAsync: async () => {
        await photos.until;
        if (uri === 'broken') throw new Error('Cannot decode');
        return {
          release: () => undefined,
          saveAsync: async ({ format }: { format: string }) => {
            photos.prepared.push({ ...limits, format });
            return { uri: `${uri}.small`, base64: `data of ${uri}` };
          },
        };
      },
    }),
  },
};

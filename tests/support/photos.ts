type Picked = { uri: string; width: number; height: number };

/** Stands in for the phone's pictures and its camera. */
export const photos = {
  /** What the person picks or takes. Nothing means that they went back. */
  toPick: [] as Picked[],
  isCameraAllowed: true,
  resized: [] as object[],
  reset() {
    this.toPick = [];
    this.isCameraAllowed = true;
    this.resized = [];
  },
};

const pick = async () =>
  photos.toPick.length
    ? { canceled: false, assets: photos.toPick }
    : { canceled: true, assets: null };

export const pickerMock = {
  launchImageLibraryAsync: pick,
  launchCameraAsync: pick,
  requestCameraPermissionsAsync: async () => ({ granted: photos.isCameraAllowed }),
};

export const manipulatorMock = {
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: (uri: string) => ({
      resize: (size: object) => photos.resized.push(size),
      renderAsync: async () => {
        if (uri === 'broken') throw new Error('Cannot decode');
        return { saveAsync: async () => ({ uri: `${uri}.small`, base64: `data of ${uri}` }) };
      },
    }),
  },
};

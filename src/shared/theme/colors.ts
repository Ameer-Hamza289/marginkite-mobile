export type Colors = {
  background: string;
  surface: string;
  border: string;
  inputBorder: string;
  text: string;
  textMuted: string;
  brand: string;
  /** Behind something good or chosen. */
  brandSoft: string;
  onBrand: string;
  danger: string;
  /** Behind something that needs a look. */
  dangerSoft: string;
  onDanger: string;
  warning: string;
  onWarning: string;
};

export const lightColors: Colors = {
  background: '#f5f7f6',
  surface: '#ffffff',
  border: '#e6ebe8',
  inputBorder: '#7b8c83',
  text: '#0f1d17',
  textMuted: '#5c6b63',
  brand: '#1c6b48',
  brandSoft: '#e3f3ea',
  onBrand: '#ffffff',
  danger: '#b42318',
  dangerSoft: '#fdecea',
  onDanger: '#ffffff',
  warning: '#fdf0c3',
  onWarning: '#5c4400',
};

export const darkColors: Colors = {
  background: '#0d1512',
  surface: '#15201b',
  border: '#26342d',
  inputBorder: '#64796e',
  text: '#eef5f1',
  textMuted: '#9aaba2',
  brand: '#5bbd8b',
  brandSoft: '#1a3328',
  onBrand: '#08140f',
  danger: '#ff8a80',
  dangerSoft: '#3a1d1b',
  onDanger: '#2b0a08',
  warning: '#4a3a05',
  onWarning: '#ffe9a3',
};

/** On the deep green of the logo, which is the same by day and by night. */
export const inkColors: Colors = {
  background: '#0f2e24',
  surface: '#1a4033',
  border: '#2a5445',
  inputBorder: '#7fa694',
  text: '#ffffff',
  textMuted: '#b3cfc3',
  brand: '#9eeec5',
  brandSoft: '#1f4d3d',
  onBrand: '#0b241c',
  danger: '#ffb0a8',
  dangerSoft: '#4a2522',
  onDanger: '#2b0a08',
  warning: '#f9e2a0',
  onWarning: '#5c4400',
};

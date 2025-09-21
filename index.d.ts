export enum OperaUploadAction {
  UPLOAD = 'upload',
  VERIFY = 'verify',
  PUBLISH = 'publish',
}
export type OperaUploadOptions = {
  packageId: string;
  email: string;
  password: string;
  packagePath: string;
  action: OperaUploadAction;
};
export function extOperaUpload(options: OperaUploadOptions): Promise<void>;

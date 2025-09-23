export enum OperaUploadAction {
  UPLOAD = 'upload',
  VERIFY = 'verify',
  PUBLISH = 'publish',
}
export type OperaUploadOptions = {
  action: OperaUploadAction;
  email: string;
  password: string;
  packagePath?: string;
  packageId?: string;
  debug?: string;
};
export function extOperaUpload(options: OperaUploadOptions): Promise<void>;

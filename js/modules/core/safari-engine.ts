/** The browser runs on the engine of Safari: Safari itself, and every browser on an iPhone or iPad. All name the same vendor. */
export const onSafariEngine = (browser: Pick<Navigator, 'vendor'>): boolean => browser.vendor.startsWith('Apple');

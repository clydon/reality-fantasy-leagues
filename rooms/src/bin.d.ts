// The one file here that isn't code (card.ts): wrangler hands it over as its bytes.
declare module "*.bin" {
  const bytes: ArrayBuffer;
  export default bytes;
}

declare module "bwip-js/generic" {
  export interface RenderOptions {
    bcid: string;
    text: string;
    scale?: number;
    height?: number;
    includetext?: boolean;
    textxalign?: "offleft" | "left" | "center" | "right" | "offright" | "justify";
    textyalign?: "above" | "below";
    textsize?: number;
    textyoffset?: number;
    paddingwidth?: number;
    paddingheight?: number;
    barcolor?: string;
    backgroundcolor?: string;
    [key: string]: unknown;
  }

  const bwipjs: {
    toSVG(options: RenderOptions): string;
  };
  export default bwipjs;
}

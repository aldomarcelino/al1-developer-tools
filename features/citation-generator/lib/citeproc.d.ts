declare module "citeproc" {
  export interface SysAdapter {
    retrieveLocale(lang: string): string;
    retrieveItem(id: string): unknown;
  }

  export class Engine {
    constructor(sys: SysAdapter, styleXml: string, lang?: string);
    updateItems(ids: string[]): void;
    makeBibliography(): [
      { entry_ids?: string[][] },
      string[]
    ] | false;
    processCitationCluster(
      cluster: {
        citationID?: string;
        citationItems: Array<{ id: string; "suppress-author"?: boolean }>;
        properties: { noteIndex: number };
      },
      citationsPre: Array<[string, number]>,
      citationsPost: Array<[string, number]>
    ): [unknown, Array<[number, string, string]>];
  }

  const CSL: { Engine: typeof Engine };
  export default CSL;
}

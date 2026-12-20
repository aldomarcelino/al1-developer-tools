import type { BuiltinCitationStyleId } from "./types.ts";

export interface CitationStyleMeta {
  id: BuiltinCitationStyleId;
  name: string;
  shortName: string;
  category: "author-date" | "numeric" | "note";
  description: string;
  exampleInText: string;
}

export const BUILTIN_CITATION_STYLES: readonly CitationStyleMeta[] = [
  {
    id: "apa-7",
    name: "APA 7th Edition",
    shortName: "APA 7",
    category: "author-date",
    description:
      "Psychology, education, social sciences, and most Indonesian university theses.",
    exampleInText: "(Smith, 2024)",
  },
  {
    id: "apa-6",
    name: "APA 6th Edition",
    shortName: "APA 6",
    category: "author-date",
    description:
      "Legacy APA edition still requested by some Indonesian journals and faculties.",
    exampleInText: "(Smith, 2024)",
  },
  {
    id: "ieee",
    name: "IEEE",
    shortName: "IEEE",
    category: "numeric",
    description: "Engineering, computer science, informatics, and technical conferences.",
    exampleInText: "[1]",
  },
  {
    id: "mla-9",
    name: "MLA 9th Edition",
    shortName: "MLA 9",
    category: "author-date",
    description: "Literature, arts, and humanities.",
    exampleInText: "(Smith 42)",
  },
  {
    id: "chicago-author-date",
    name: "Chicago 17th (Author-Date)",
    shortName: "Chicago A-D",
    category: "author-date",
    description: "Social and natural sciences using parenthetical author-date citations.",
    exampleInText: "(Smith 2024)",
  },
  {
    id: "chicago-note",
    name: "Chicago 17th (Notes & Bibliography)",
    shortName: "Chicago Note",
    category: "note",
    description: "History, humanities, and law using numbered footnotes.",
    exampleInText: "1",
  },
  {
    id: "harvard",
    name: "Harvard (Cite Them Right)",
    shortName: "Harvard",
    category: "author-date",
    description:
      "Widely used in UK, Australian, and international business/economics programs.",
    exampleInText: "(Smith, 2024)",
  },
  {
    id: "vancouver",
    name: "Vancouver",
    shortName: "Vancouver",
    category: "numeric",
    description: "Medicine, nursing, public health, and biomedical journals.",
    exampleInText: "(1)",
  },
  {
    id: "ama",
    name: "AMA 11th Edition",
    shortName: "AMA",
    category: "numeric",
    description: "American Medical Association style for clinical and health sciences.",
    exampleInText: "1",
  },
  {
    id: "acs",
    name: "ACS (American Chemical Society)",
    shortName: "ACS",
    category: "numeric",
    description: "Chemistry, pharmacy, and chemical engineering.",
    exampleInText: "(1)",
  },
  {
    id: "turabian",
    name: "Turabian 9th Edition",
    shortName: "Turabian",
    category: "note",
    description: "Student-focused variant of Chicago Notes & Bibliography for theses.",
    exampleInText: "1",
  },
] as const;

export const CSL_LOCALES: Record<"en-US" | "id-ID", string> = {
  "en-US": `<?xml version="1.0" encoding="utf-8"?>
<locale xmlns="http://purl.org/net/xbiblio/csl" version="1.0" xml:lang="en-US">
  <terms>
    <term name="no date" form="short">n.d.</term>
    <term name="et-al">et al.</term>
    <term name="and">and</term>
    <term name="retrieved">Retrieved</term>
    <term name="from">from</term>
    <term name="accessed">accessed</term>
    <term name="edition" form="short">ed.</term>
    <term name="volume" form="short">vol.</term>
    <term name="issue" form="short">no.</term>
    <term name="page" form="short"><single>p.</single><multiple>pp.</multiple></term>
    <term name="editor" form="short"><single>Ed.</single><multiple>Eds.</multiple></term>
    <term name="in">In</term>
    <term name="open-quote">“</term>
    <term name="close-quote">”</term>
    <term name="open-inner-quote">‘</term>
    <term name="close-inner-quote">’</term>
  </terms>
</locale>`,
  "id-ID": `<?xml version="1.0" encoding="utf-8"?>
<locale xmlns="http://purl.org/net/xbiblio/csl" version="1.0" xml:lang="id-ID">
  <terms>
    <term name="no date" form="short">t.t.</term>
    <term name="et-al">dkk.</term>
    <term name="and">dan</term>
    <term name="retrieved">Diakses</term>
    <term name="from">dari</term>
    <term name="accessed">diakses</term>
    <term name="edition" form="short">ed.</term>
    <term name="volume" form="short">vol.</term>
    <term name="issue" form="short">no.</term>
    <term name="page" form="short"><single>hlm.</single><multiple>hlm.</multiple></term>
    <term name="editor" form="short"><single>Ed.</single><multiple>Ed.</multiple></term>
    <term name="in">Dalam</term>
    <term name="open-quote">“</term>
    <term name="close-quote">”</term>
    <term name="open-inner-quote">‘</term>
    <term name="close-inner-quote">’</term>
  </terms>
</locale>`,
};

function buildAuthorDateStyle(opts: {
  id: string;
  title: string;
  andTerm: "symbol" | "text";
  etAlMin: number;
  etAlUseFirst: number;
  yearParens: boolean;
  commaBetweenAuthorYear: boolean;
  showUrlPrefix: boolean;
  mlaStyle?: boolean;
}): string {
  const andAttr = opts.andTerm === "symbol" ? ' and="symbol"' : ' and="text"';
  const yearPrefix = opts.yearParens ? "(" : "";
  const yearSuffix = opts.yearParens ? ")." : ".";
  const citeDelim = opts.commaBetweenAuthorYear ? ", " : " ";

  return `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="in-text" version="1.0" demote-non-dropping-particle="never">
  <info>
    <title>${opts.title}</title>
    <id>https://ramupod.com/csl/${opts.id}</id>
    <updated>2026-01-01T00:00:00+00:00</updated>
  </info>
  <macro name="author">
    <names variable="author">
      <name name-as-sort-order="all"${andAttr} initialize-with=". " delimiter=", " delimiter-precedes-last="always"/>
      <label form="short" prefix=" (" suffix=")"/>
      <substitute>
        <names variable="editor"/>
        <text variable="title"/>
      </substitute>
    </names>
  </macro>
  <macro name="author-short">
    <names variable="author">
      <name form="short"${andAttr} delimiter=", " initialize-with=". "/>
      <substitute>
        <names variable="editor"/>
        <text variable="title" form="short"/>
      </substitute>
    </names>
  </macro>
  <macro name="issued">
    <choose>
      <if variable="issued">
        <date variable="issued">
          <date-part name="year"/>
        </date>
        <text variable="year-suffix"/>
      </if>
      <else>
        <text term="no date" form="short"/>
      </else>
    </choose>
  </macro>
  <macro name="container">
    <choose>
      <if type="article-journal article-magazine article-newspaper paper-conference" match="any">
        <group delimiter=", ">
          <text variable="container-title" font-style="italic"/>
          <group>
            <text variable="volume" font-style="italic"/>
            <text variable="issue" prefix="(" suffix=")"/>
          </group>
          <text variable="page"/>
        </group>
      </if>
      <else-if type="chapter">
        <group delimiter=", ">
          <group delimiter=" ">
            <text term="in"/>
            <text variable="container-title" font-style="italic"/>
          </group>
          <text variable="page" prefix="pp. "/>
          <text variable="publisher"/>
        </group>
      </else-if>
      <else>
        <group delimiter=", ">
          <text variable="container-title" font-style="italic"/>
          <text variable="edition" suffix=" ed."/>
          <text variable="publisher"/>
        </group>
      </else>
    </choose>
  </macro>
  <macro name="access">
    <choose>
      <if variable="DOI">
        <text variable="DOI" prefix="https://doi.org/"/>
      </if>
      <else-if variable="URL">
        <text variable="URL"${opts.showUrlPrefix ? ' prefix="Retrieved from "' : ""}/>
      </else-if>
    </choose>
  </macro>
  <citation et-al-min="${opts.etAlMin}" et-al-use-first="${opts.etAlUseFirst}" disambiguate-add-year-suffix="true" collapse="year">
    <layout prefix="(" suffix=")" delimiter="; ">
      <group delimiter="${citeDelim}">
        <text macro="author-short"/>
        <text macro="issued"/>
      </group>
    </layout>
  </citation>
  <bibliography hanging-indent="true" et-al-min="21" et-al-use-first="19" entry-spacing="1">
    <sort>
      <key macro="author"/>
      <key macro="issued"/>
      <key variable="title"/>
    </sort>
    <layout suffix=".">
      <group delimiter=" ">
        <text macro="author" suffix="${opts.mlaStyle ? "." : ""}"/>
        <group prefix="${yearPrefix}" suffix="${yearSuffix}">
          <text macro="issued"/>
        </group>
        <choose>
          <if type="article-journal article-magazine article-newspaper chapter paper-conference" match="any">
            <text variable="title" suffix="."/>
          </if>
          <else>
            <text variable="title" font-style="italic" suffix="."/>
          </else>
        </choose>
        <text macro="container" suffix="."/>
        <text macro="access"/>
      </group>
    </layout>
  </bibliography>
</style>`;
}

function buildNumericStyle(opts: {
  id: string;
  title: string;
  bracketed: boolean;
  paren: boolean;
}): string {
  const prefix = opts.bracketed ? "[" : opts.paren ? "(" : "";
  const suffix = opts.bracketed ? "]" : opts.paren ? ")" : "";
  const bibNum = opts.bracketed ? ' prefix="[" suffix="] "' : ' suffix=". "';

  return `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="in-text" version="1.0" demote-non-dropping-particle="never">
  <info>
    <title>${opts.title}</title>
    <id>https://ramupod.com/csl/${opts.id}</id>
    <updated>2026-01-01T00:00:00+00:00</updated>
  </info>
  <macro name="author">
    <names variable="author">
      <name initialize-with=". " and="text" delimiter=", " delimiter-precedes-last="always"/>
      <substitute>
        <names variable="editor"/>
        <text variable="title"/>
      </substitute>
    </names>
  </macro>
  <macro name="issued">
    <choose>
      <if variable="issued">
        <date variable="issued">
          <date-part name="year"/>
        </date>
      </if>
      <else>
        <text term="no date" form="short"/>
      </else>
    </choose>
  </macro>
  <citation collapse="citation-number">
    <sort>
      <key variable="citation-number"/>
    </sort>
    <layout prefix="${prefix}" suffix="${suffix}" delimiter=", ">
      <text variable="citation-number"/>
    </layout>
  </citation>
  <bibliography hanging-indent="true" entry-spacing="1" et-al-min="7" et-al-use-first="3">
    <layout suffix=".">
      <text variable="citation-number"${bibNum}/>
      <group delimiter=", ">
        <text macro="author"/>
        <choose>
          <if type="article-journal paper-conference chapter" match="any">
            <text variable="title" quotes="true"/>
            <text variable="container-title" font-style="italic"/>
          </if>
          <else>
            <text variable="title" font-style="italic"/>
            <text variable="publisher"/>
          </else>
        </choose>
        <text variable="volume" prefix="vol. "/>
        <text variable="issue" prefix="no. "/>
        <text variable="page" prefix="pp. "/>
        <text macro="issued"/>
        <text variable="DOI" prefix="doi: "/>
        <text variable="URL"/>
      </group>
    </layout>
  </bibliography>
</style>`;
}

function buildNoteStyle(id: string, title: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="note" version="1.0" demote-non-dropping-particle="never">
  <info>
    <title>${title}</title>
    <id>https://ramupod.com/csl/${id}</id>
    <updated>2026-01-01T00:00:00+00:00</updated>
  </info>
  <macro name="author-note">
    <names variable="author">
      <name and="text" delimiter=", "/>
      <substitute>
        <names variable="editor"/>
        <text variable="title"/>
      </substitute>
    </names>
  </macro>
  <macro name="author-bib">
    <names variable="author">
      <name name-as-sort-order="first" and="text" delimiter=", "/>
      <substitute>
        <names variable="editor"/>
        <text variable="title"/>
      </substitute>
    </names>
  </macro>
  <macro name="issued">
    <choose>
      <if variable="issued">
        <date variable="issued">
          <date-part name="year"/>
        </date>
      </if>
      <else>
        <text term="no date" form="short"/>
      </else>
    </choose>
  </macro>
  <citation et-al-min="4" et-al-use-first="1">
    <layout suffix="." delimiter="; ">
      <choose>
        <if position="subsequent">
          <group delimiter=", ">
            <names variable="author">
              <name form="short"/>
              <substitute>
                <text variable="title" form="short"/>
              </substitute>
            </names>
            <text variable="title" form="short" quotes="true"/>
          </group>
        </if>
        <else>
          <group delimiter=", ">
            <text macro="author-note"/>
            <text variable="title" quotes="true"/>
            <text variable="container-title" font-style="italic"/>
            <text variable="publisher"/>
            <text macro="issued"/>
            <text variable="page"/>
            <text variable="DOI" prefix="https://doi.org/"/>
          </group>
        </else>
      </choose>
    </layout>
  </citation>
  <bibliography hanging-indent="true" entry-spacing="1">
    <sort>
      <key macro="author-bib"/>
      <key macro="issued"/>
      <key variable="title"/>
    </sort>
    <layout suffix=".">
      <group delimiter=". ">
        <text macro="author-bib"/>
        <text variable="title" quotes="true"/>
        <group delimiter=", ">
          <text variable="container-title" font-style="italic"/>
          <text variable="volume"/>
          <text variable="issue" prefix="no. "/>
          <text variable="publisher"/>
          <text macro="issued"/>
          <text variable="page"/>
        </group>
        <text variable="DOI" prefix="https://doi.org/"/>
        <text variable="URL"/>
      </group>
    </layout>
  </bibliography>
</style>`;
}

export const BUILTIN_CSL_XML: Record<BuiltinCitationStyleId, string> = {
  "apa-7": buildAuthorDateStyle({
    id: "apa-7",
    title: "APA 7th Edition",
    andTerm: "symbol",
    etAlMin: 3,
    etAlUseFirst: 1,
    yearParens: true,
    commaBetweenAuthorYear: true,
    showUrlPrefix: false,
  }),
  "apa-6": buildAuthorDateStyle({
    id: "apa-6",
    title: "APA 6th Edition",
    andTerm: "symbol",
    etAlMin: 6,
    etAlUseFirst: 1,
    yearParens: true,
    commaBetweenAuthorYear: true,
    showUrlPrefix: true,
  }),
  "mla-9": buildAuthorDateStyle({
    id: "mla-9",
    title: "MLA 9th Edition",
    andTerm: "text",
    etAlMin: 3,
    etAlUseFirst: 1,
    yearParens: false,
    commaBetweenAuthorYear: false,
    showUrlPrefix: false,
    mlaStyle: true,
  }),
  "chicago-author-date": buildAuthorDateStyle({
    id: "chicago-author-date",
    title: "Chicago 17th Author-Date",
    andTerm: "text",
    etAlMin: 4,
    etAlUseFirst: 1,
    yearParens: false,
    commaBetweenAuthorYear: false,
    showUrlPrefix: false,
  }),
  harvard: buildAuthorDateStyle({
    id: "harvard",
    title: "Harvard Cite Them Right",
    andTerm: "text",
    etAlMin: 4,
    etAlUseFirst: 1,
    yearParens: true,
    commaBetweenAuthorYear: true,
    showUrlPrefix: false,
  }),
  ieee: buildNumericStyle({
    id: "ieee",
    title: "IEEE",
    bracketed: true,
    paren: false,
  }),
  vancouver: buildNumericStyle({
    id: "vancouver",
    title: "Vancouver",
    bracketed: false,
    paren: true,
  }),
  ama: buildNumericStyle({
    id: "ama",
    title: "AMA",
    bracketed: false,
    paren: false,
  }),
  acs: buildNumericStyle({
    id: "acs",
    title: "ACS",
    bracketed: false,
    paren: true,
  }),
  "chicago-note": buildNoteStyle("chicago-note", "Chicago 17th Notes & Bibliography"),
  turabian: buildNoteStyle("turabian", "Turabian 9th Edition"),
};

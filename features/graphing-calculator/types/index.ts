export type WorkspaceMode = "graphing" | "algebra" | "calculus" | "calculator";

export type AngleMode = "rad" | "deg";

export type LineStyle = "solid" | "dashed" | "dotted";

export type ExpressionKind = "function" | "point" | "constant" | "empty";

export interface MathExpressionItem {
  id: string;
  raw: string;
  color: string;
  visible: boolean;
  lineStyle: LineStyle;
  lineWidth: number;
}

export interface ParsedExpressionInfo {
  id: string;
  raw: string;
  normalized: string;
  kind: ExpressionKind;
  /** Function name if defined as f(x) = ... */
  fnName?: string;
  /** Variable name, defaults to "x" */
  variable: string;
  /** Evaluatable expression body (right-hand side) */
  body: string;
  /** Undefined scalar parameter names (excluding x, e, pi, built-ins, and defined functions) */
  parameters: string[];
  /** Explicit point coordinates if kind === "point" */
  point?: { x: number; y: number };
  /** Error message if invalid */
  error?: string;
  errorCode?:
    | "syntax"
    | "parentheses"
    | "unsupported"
    | "circular"
    | "complexity"
    | "empty";
}

export interface ParameterSlider {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  animating?: boolean;
}

export interface GraphViewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface GraphSettings {
  showGrid: boolean;
  gridDensity: "sparse" | "normal" | "dense";
  showAxes: boolean;
  showAxisLabels: boolean;
  equalAxis: boolean;
  angleMode: AngleMode;
  defaultLineWidth: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface GraphMarker {
  id: string;
  x: number;
  y: number;
  kind: "root" | "y-intercept" | "intersection" | "extrema";
  exprIds: string[];
  labels: string[];
  exact: boolean;
  color: string;
}

export type AlgebraOperation =
  | "simplify"
  | "expand"
  | "factor"
  | "solve"
  | "substitute"
  | "evaluate";

export type CalculusOperation =
  | "derivative"
  | "integral-definite"
  | "integral-indefinite"
  | "limit";

export type VerificationStatus = "correct" | "incorrect" | "inconclusive";

export interface SolutionStep {
  before: string;
  after: string;
  rule: string;
  explanationEn: string;
  explanationId: string;
}

export interface SymbolicResult {
  operation: AlgebraOperation | CalculusOperation;
  input: string;
  result: string;
  latex: string;
  numericApprox?: string;
  exact: boolean;
  domainRestriction?: string;
  alternativeForms?: {
    simplified?: string;
    expanded?: string;
    factored?: string;
  };
  steps?: SolutionStep[];
  stepsUnavailableReason?: "unsupported" | "complex";
  error?: string;
  plottableBody?: string;
}

export interface VerificationResult {
  status: VerificationStatus;
  reasonEn: string;
  reasonId: string;
  expected?: string;
  counterexample?: { x: number; expected: number; actual: number };
}

export interface FunctionAnalysisResult {
  exprId: string;
  label: string;
  functionType: "linear" | "quadratic" | "polynomial" | "rational" | "trigonometric" | "exponential" | "logarithmic" | "radical" | "absolute" | "general";
  roots: { x: number; exact: boolean }[];
  yIntercept: number | null;
  extrema: { x: number; y: number; kind: "min" | "max"; exact: boolean }[];
  derivative?: string;
  derivativeLatex?: string;
  factoredForm?: string;
  expandedForm?: string;
  symmetry?: "even" | "odd" | "neither";
  domainNote?: string;
  rangeNote?: string;
  verticalAsymptotes: number[];
}

export interface ExamplePreset {
  id: string;
  topic: "basic" | "algebra" | "trigonometry" | "calculus" | "applications";
  titleEn: string;
  titleId: string;
  descriptionEn: string;
  descriptionId: string;
  mode: WorkspaceMode;
  expressions: Array<{
    raw: string;
    lineStyle?: LineStyle;
  }>;
  parameters?: Array<{
    name: string;
    value: number;
    min: number;
    max: number;
    step: number;
  }>;
  viewport?: GraphViewport;
  algebraPreset?: {
    operation: AlgebraOperation;
    expression: string;
    variable?: string;
    subValue?: string;
  };
  calculusPreset?: {
    operation: CalculusOperation;
    expression: string;
    order?: number;
    lowerBound?: string;
    upperBound?: string;
    limitPoint?: string;
  };
}

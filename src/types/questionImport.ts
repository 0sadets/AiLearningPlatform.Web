export interface ImportedAnswerOptionDto {
  text: string;
  isCorrect: boolean;
  order: number;
}

export interface ImportedQuestionDto {
  text: string;
  type: number;
  points: number;
  answerOptions: ImportedAnswerOptionDto[];

  isAiGenerated: boolean;
  knowledgeConceptIds: number[];

  sourceMaterialId: number | null;
  sourceMaterialTitle: string | null;
  sourceChunkIndex: number | null;
  sourceExcerpt: string | null;
}

export interface QuestionImportRowDto {
  sheetName: string | null;
  rowNumber: number | null;
  isValid: boolean;
  errors: string[];
  question: ImportedQuestionDto | null;
  warnings: string[];
}

export interface QuestionImportPreviewDto {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  rows: QuestionImportRowDto[];
  skippedSheets: string[];
}
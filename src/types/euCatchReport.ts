interface ICatchSubmissionValidationError {
  id: string;
  field: string;
  message: string;
}

interface ICatchSubmissionFailure {
  documentNumber: string;
  timestamp?: string;
  code?: string;
  message?: string;
  validationErrors: ICatchSubmissionValidationError[];
}

export interface ICatchSubmissionSuccess {
  documentNumber: string;
  /** EU CATCH acknowledgement IssueDateTime (catchSubmission.timestamp) normalised to UTC ISO-8601; null when absent or unparseable */
  timestamp: string | null;
}

export interface ICatchSubmissionStatsResult {
  documentType: string;
  dateFrom: string;
  dateTo: string;
  successCount: number;
  failureCount: number;
  successes: ICatchSubmissionSuccess[];
  failures: ICatchSubmissionFailure[];
}
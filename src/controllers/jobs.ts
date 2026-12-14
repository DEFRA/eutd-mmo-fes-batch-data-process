import { refreshRiskingData } from '../data/cache';
import { landingsAndReportingCron, exceeding14DayLandingsAndReportingCron, resetLandingStatusJob, resubmitSdToTrade } from "../landings/landingsUpdater";
import { getCatchSubmissionStats } from '../persistence/catchCerts';
import logger from "../logger";
import { ICatchSubmissionStatsResult } from '../types/euCatchReport';
import { IDocumentModel } from '../types/document';

export const runLandingsAndReportingJob = async (): Promise<void> => {
  logger.info('[RUN-LANDINGS-AND-REPORTING-JOB][START]');

  logger.info('[RUN-LANDINGS-AND-REPORTING-JOB][REFRESH-RISKING-DATA]');
  await refreshRiskingData()
    .catch(e => logger.error(`[RUN-LANDINGS-AND-REPORTING-JOB][REFRESH-RISKING-DATA][ERROR][${e}]`));

  logger.info('[RUN-LANDINGS-AND-REPORTING-JOB][REPROCESS-LANDINGS]');
  await resetLandingStatusJob()
    .catch(e => logger.error(`[RUN-LANDINGS-AND-REPORTING-JOB][REPROCESS-LANDINGS][ERROR][${e}]`));

  logger.info('[RUN-LANDINGS-AND-REPORTING-JOB][LANDINGS-AND-REPORTING-CRON]');
  await landingsAndReportingCron()
    .catch(e => logger.error(`[RUN-LANDINGS-AND-REPORTING-JOB][LANDINGS-AND-REPORTING-CRON][ERROR][${e}]`));

  logger.info('[RUN-LANDINGS-AND-REPORTING-JOB][EXCEEDING-14-DAY-LANDINGS-AND-REPORTING-CRON]');
  await exceeding14DayLandingsAndReportingCron()
    .catch(e => logger.error(`[RUN-LANDINGS-AND-REPORTING-JOB][EXCEEDING-14-DAY-LANDINGS-AND-REPORTING-CRON][ERROR][${e}]`));

  logger.info('[RESUBMIT-SD-TO-TRADE][TRADE-SD]');
  await resubmitSdToTrade()
    .catch(e => logger.error(`[RESUBMIT-SD-TO-TRADE][FAILED-TRADE-SD][ERROR][${e}]`));

  logger.info('[RUN-LANDINGS-AND-REPORTING-JOB][SUCCESS]');
}

// The authoritative EU submission time is catchSubmission.timestamp (EU CATCH acknowledgement
// IssueDateTime, received via the Boomi callback). It is never substituted with createdAt.
const toUtcIsoTimestamp = (value?: string): string | null => {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export const runCatchSubmissionStats = async (documentType: string, dateFrom: string, dateTo: string): Promise<ICatchSubmissionStatsResult> => {
  const { successes, failures } = await getCatchSubmissionStats(documentType, dateFrom, dateTo);

  return {
    documentType,
    dateFrom,
    dateTo,
    successCount: successes.length,
    failureCount: failures.length,
    successes: successes.map((doc: IDocumentModel) => ({
      documentNumber: doc.documentNumber,
      timestamp: toUtcIsoTimestamp((doc as any).catchSubmission?.timestamp)
    })),
    failures: failures.map((doc: IDocumentModel) => ({
      documentNumber: doc.documentNumber,
      timestamp: doc.createdAt?.toISOString(),
      code: (doc as any).catchSubmission?.faultCode,
      message: (doc as any).catchSubmission?.faultString,
      validationErrors: (doc as any).catchSubmission?.validationErrors ?? []
    }))
  };
}
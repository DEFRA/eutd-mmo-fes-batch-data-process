const moment = require('moment');
import { connectTestMongo, disconnectTestMongo } from '../../helpers/mongoTestConnection';

import { DocumentModel } from '../../../src/types/document';
import { FailedOnlineCertificates } from '../../../src/types/query';
import {
  getCatchCerts,
  getCatchSubmissionStats,
  getCertificateByDocumentNumber,
  getCertificateByDocumentNumberWithNumberOfFailedAttempts,
  upsertCertificate
} from '../../../src/persistence/catchCerts';
import {
  DocumentStatuses,
  LandingStatus,
} from "mmo-shared-reference-data";

describe('MongoMemoryServer - Wrapper to run inMemory Database', () => {

  beforeAll(async () => {
    await connectTestMongo();
  });

  afterAll(async () => {
    await disconnectTestMongo();
  });

  describe('fetching catch certificates', () => {

    beforeEach(async () => {
      await DocumentModel.deleteMany({});
    });

    describe('when fetching with basic filters', () => {

      it('can fetch catch certificates', async () => {

        const catchCert = new DocumentModel({
          __t: "catchCert",
          documentNumber: "CC1",
          status: "COMPLETE",
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
              {
                speciesCode: "COD",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 500 },
                ]
              },
            ],
          },
        })
        await catchCert.save()

        const res = await getCatchCerts({})

        expect(res).toHaveLength(1)
        const first: any = res[0]
        expect(first.exportData.products).toHaveLength(2)

      })

      it('can fetch multiple catch certificates', async () => {

        let catchCert = new DocumentModel({
          __t: "catchCert",
          documentNumber: "CC1",
          status: "COMPLETE",
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
            ],
          },
        })
        await catchCert.save()

        catchCert = new DocumentModel({
          __t: "catchCert",
          documentNumber: "CC2",
          status: "COMPLETE",
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "COD",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 500 },
                ]
              },
            ],
          },
        })
        await catchCert.save()

        const res = await getCatchCerts({})

        expect(res).toHaveLength(2)

      })

      it('wont return certs with a status other than COMPLETE', async () => {
        const catchCert = new DocumentModel({
          status: "DRAFT",
          __t: "catchCert",
          documentNumber: "CC1",
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
            ],
          },
        })
        await catchCert.save()
        const res = await getCatchCerts({})
        expect(res).toHaveLength(0)
      })

      it('will handle duplicate documents', async () => {
        const catchCert = new DocumentModel({
          status: "COMPLETE",
          __t: "catchCert",
          documentNumber: "CC1",
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
            ],
          },
        })
        await catchCert.save()

        const duplicateCatchCert = new DocumentModel({
          __t: "catchCert",
          documentNumber: "CC1",
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
            ],
          },
        })
        await duplicateCatchCert.save()

        const res = await getCatchCerts({})
        expect(res).toHaveLength(1)
      })

      it('will only return certs after fromDate when fromDate is specified', async () => {

        const catchCert = new DocumentModel({
          status: "COMPLETE",
          __t: "catchCert",
          documentNumber: "CC1",
          createdAt: "2019-10-18T23:59:59.999Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
            ],
          },
        })
        await catchCert.save()

        let res

        res = await getCatchCerts({})
        expect(res).toHaveLength(1)

        res = await getCatchCerts({ fromDate: moment.utc('2019-10-19').startOf('day') })
        expect(res).toHaveLength(0)

      })

      it('will only return certs after fromDate when fromDate is specified boundery', async () => {

        const catchCert = new DocumentModel({
          status: "COMPLETE",
          __t: "catchCert",
          documentNumber: "CC1",
          createdAt: "2019-10-19T00:00:00.000Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com",
          exportData: {
            products: [
              {
                speciesCode: "LBE",
                caughtBy: [
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                  { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100 }
                ]
              },
            ],
          },
        })
        await catchCert.save()

        const res = await getCatchCerts({ fromDate: moment.utc('2019-10-19').startOf('day') })
        expect(res).toHaveLength(1)

      })

    })

    describe('when filtering on functions used in the investigation action', () => {

      describe('on documentNumber', () => {

        it('can find a single document', async () => {

          const catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          const res = await getCatchCerts({ documentNumber: 'CC1' })

          expect(res).toHaveLength(1)

          expect(res[0].documentNumber).toBe('CC1')

        })

        it('will not find document that does not exist', async () => {

          const catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          const res = await getCatchCerts({ documentNumber: 'CC2' })

          expect(res).toHaveLength(0)

        })

        it('will find document from multiple doucments', async () => {

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          const res = await getCatchCerts({ documentNumber: 'CC1' })

          expect(res).toHaveLength(1)

        })


      })

      describe('on pln', () => {

        it('can find a single document', async () => {

          const catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          const res = await getCatchCerts({ pln: 'WA1' })

          expect(res).toHaveLength(1)

        })

        it('will not find document that does not exist', async () => {

          const catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          const res = await getCatchCerts({ pln: 'NO WAY' })

          expect(res).toHaveLength(0)

        })

        it('will find multiple documents', async () => {

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                    { vessel: "DAYBREAK", pln: "WA2", date: "2019-07-10", weight: 100 },
                  ]
                },
                {
                  speciesCode: "BOB",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                    { vessel: "DAYBREAK", pln: "WA3", date: "2019-07-10", weight: 100 },
                  ]
                },
              ],
            }
          })
          await catchCert.save()

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC3",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA2", date: "2019-07-10", weight: 100 }]
                },
              ],
            }
          })
          await catchCert.save()

          const res = await getCatchCerts({ pln: 'WA1' })

          expect(res).toHaveLength(2)

          expect(res[0].documentNumber).toBe('CC1')
          expect(res[1].documentNumber).toBe('CC2')

        })


      })

      describe('on exporter', () => {

          it.each([
            {
              description: 'find a single document',
              queryExporter: 'BOB',
              expectedLength: 1,
              seed: async () => {
                const catchCert = new DocumentModel({
                  status: "COMPLETE",
                  __t: "catchCert",
                  documentNumber: "CC1",
                  createdAt: "2019-10-19T00:00:00.000Z",
                  createdBy: "Bob",
                  createdByEmail: "foo@foo.com",
                  exportData: {
                    products: [
                      {
                        speciesCode: "LBE",
                        caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                      },
                    ],
                    exporterDetails: { exporterCompanyName: "BOB" }
                  },
                });
                await catchCert.save();
              },
            },
            {
              description: 'not find a document that does not exist',
              queryExporter: 'NO WAY',
              expectedLength: 0,
              seed: async () => {
                const catchCert = new DocumentModel({
                  status: "COMPLETE",
                  __t: "catchCert",
                  documentNumber: "CC1",
                  createdAt: "2019-10-19T00:00:00.000Z",
                  createdBy: "Bob",
                  createdByEmail: "foo@foo.com",
                  exportData: {
                    products: [
                      {
                        speciesCode: "LBE",
                        caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                      },
                    ],
                    exporterDetails: { exporterCompanyName: "BOB" }
                  },
                });
                await catchCert.save();
              },
            },
            {
              description: 'find multiple documents',
              queryExporter: 'BOB',
              expectedLength: 2,
              seed: async () => {
                let catchCert = new DocumentModel({
                  status: "COMPLETE",
                  __t: "catchCert",
                  documentNumber: "CC1",
                  createdAt: "2019-10-19T00:00:00.000Z",
                  createdBy: "Bob",
                  createdByEmail: "foo@foo.com",
                  exportData: {
                    products: [
                      {
                        speciesCode: "LBE",
                        caughtBy: [
                          { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                        ]
                      },
                      {
                        speciesCode: "BOB",
                        caughtBy: [
                          { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 },
                        ]
                      },
                    ],
                    exporterDetails: { exporterCompanyName: "BOB" }
                  },
                });
                await catchCert.save();

                catchCert = new DocumentModel({
                  status: "COMPLETE",
                  __t: "catchCert",
                  documentNumber: "CC2",
                  createdAt: "2019-10-19T00:00:00.000Z",
                  createdBy: "Bob",
                  createdByEmail: "foo@foo.com",
                  exportData: {
                    products: [
                      {
                        speciesCode: "LBE",
                        caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                      },
                    ],
                    exporterDetails: { exporterCompanyName: "BOB" }
                  },
                });
                await catchCert.save();

                catchCert = new DocumentModel({
                  status: "COMPLETE",
                  __t: "catchCert",
                  documentNumber: "CC2",
                  createdAt: "2019-10-19T00:00:00.000Z",
                  createdBy: "Bob",
                  createdByEmail: "foo@foo.com",
                  exportData: {
                    products: [
                      {
                        speciesCode: "LBE",
                        caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                      },
                    ],
                    exporterDetails: { exporterCompanyName: "FRED" }
                  },
                });
                await catchCert.save();
              },
            },
          ])('will $description', async ({ seed, queryExporter, expectedLength }) => {
            await seed();

            const res = await getCatchCerts({ exporter: queryExporter });

            expect(res).toHaveLength(expectedLength);
          });

        it('will ignore case', async () => {
          const catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [{ vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100 }]
                },
              ],
              exporterDetails: { exporterCompanyName: "The Quick Brown Fox" }
            },
          })
          await catchCert.save()

          const res = await getCatchCerts({ exporter: 'the quick brown fox' })

          expect(res).toHaveLength(1)
        });

      });

      describe('on landing status', () => {

        it('will find a single document', async () => {

          const landingStatuses: LandingStatus[] = [LandingStatus.Complete];

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100, _status: "HAS_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100, _status: "PENDING_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          const res = await getCatchCerts({ landingStatuses });

          expect(res).toHaveLength(1);

        });

        it('will not find a document if none exist', async () => {
          const landingStatuses: LandingStatus[] = [LandingStatus.Complete];

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100, _status: "PENDING_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100, _status: "PENDING_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          const res = await getCatchCerts({ landingStatuses });

          expect(res).toHaveLength(0);
        });

        it('will find all documents that have at least one landing that is pending landing data', async () => {

          const landingStatuses: LandingStatus[] = [LandingStatus.Pending];

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-9", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100, _status: "PENDING_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-12", weight: 100, _status: "HAS_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          const res = await getCatchCerts({ landingStatuses });

          expect(res).toHaveLength(1);

        });

        it('will find all documents that have at least one landing that has landing data', async () => {

          const landingStatuses: LandingStatus[] = [LandingStatus.Complete];

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-9", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100, _status: "PENDING_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-12", weight: 100, _status: "HAS_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          const res = await getCatchCerts({ landingStatuses });

          expect(res).toHaveLength(2);

        });

        it('will find all documents that have at least one landing that has a landing that has exceeded data limit', async () => {
          const landingStatuses: LandingStatus[] = [LandingStatus.Exceeded14Days];

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-9", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100, _status: "EXCEEDED_14_DAY_LIMIT" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-12", weight: 100, _status: "HAS_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC3",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-12", weight: 100, _status: "EXCEEDED_14_DAY_LIMIT" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          const res = await getCatchCerts({ landingStatuses });

          expect(res).toHaveLength(2);
        });

        it('will find all documents that have at least one landing that is pending landing OR has landing data', async () => {
          const landingStatuses: LandingStatus[] = [LandingStatus.Pending, LandingStatus.Complete];

          let catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC1",
            createdAt: "2019-10-19T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-9", weight: 100, _status: "HAS_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-10", weight: 100, _status: "PENDING_LANDING_DATA" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-11", weight: 100, _status: "EXCEEDED_14_DAY_LIMIT" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC2",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-12", weight: 100, _status: "HAS_LANDING_DATA" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          catchCert = new DocumentModel({
            status: "COMPLETE",
            __t: "catchCert",
            documentNumber: "CC3",
            createdAt: "2019-10-20T00:00:00.000Z",
            createdBy: "Bob",
            createdByEmail: "foo@foo.com",
            exportData: {
              products: [
                {
                  speciesCode: "LBE",
                  caughtBy: [
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-12", weight: 100, _status: "EXCEEDED_14_DAY_LIMIT" },
                    { vessel: "DAYBREAK", pln: "WA1", date: "2019-07-13", weight: 100, _status: "EXCEEDED_14_DAY_LIMIT" }
                  ]
                },
              ],
            }
          });

          await catchCert.save();

          const res = await getCatchCerts({ landingStatuses });

          expect(res).toHaveLength(2);
        });

      });

    })

  });

  describe('retrieving VOID documents', () => {

    beforeEach(async () => {
      await DocumentModel.deleteMany({});
    });

    it('will retrieve a single document with VOID status', async () => {

      const catchCert = new DocumentModel({
        __t: "catchCert",
        status: "VOID",
        documentNumber: "5230495340934580593458230495823540",
        createdAt: "2019-10-19T00:00:00.000Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: { products: [] }
      })
      await catchCert.save()

      const res = await getCatchCerts({ documentStatus: 'VOID', documentNumber: '5230495340934580593458230495823540' })
      expect(res[0].documentNumber).toBe('5230495340934580593458230495823540')
    })

    it('will retrieve documents with VOID status', async () => {

      let catchCert

      catchCert = new DocumentModel({
        __t: "catchCert",
        status: "VOID",
        documentNumber: "CC1",
        createdAt: "2019-10-19T00:00:00.000Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: { products: [] }
      })
      await catchCert.save()

      catchCert = new DocumentModel({
        __t: "catchCert",
        status: "VOID",
        documentNumber: "CC2",
        createdAt: "2019-10-19T00:00:00.000Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: { products: [] }
      })
      await catchCert.save()

      let res

      res = await getCatchCerts({})
      expect(res).toHaveLength(0)

      res = await getCatchCerts({ documentStatus: 'COMPLETE' })
      expect(res).toHaveLength(0)

      res = await getCatchCerts({ documentStatus: 'VOID' })
      expect(res).toHaveLength(2)

    })

  });

  describe('reading individual certificates', () => {

    beforeEach(async () => {
      await DocumentModel.deleteMany({});
      await FailedOnlineCertificates.deleteMany({});
    });

    it('can find a certificate by its document number', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-TEST-AFJ",
        status: DocumentStatuses.Complete,
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      await model.save()

      const certificate = await getCertificateByDocumentNumber('GBR-TEST-AFJ')

      expect(certificate.status).toBe(DocumentStatuses.Complete)
    })

    it('can find a certificate by its document number with the number of failed attempts', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Draft,
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      let failedOnlineCertificatesModel

      failedOnlineCertificatesModel = new FailedOnlineCertificates({
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Blocked,
        createdAt: "2019-07-10T08:26:06.939Z"
      })

      await failedOnlineCertificatesModel.save()

      failedOnlineCertificatesModel = new FailedOnlineCertificates({
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Blocked,
        createdAt: "2019-07-11T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      await failedOnlineCertificatesModel.save()

      await model.save()

      const certificate = await getCertificateByDocumentNumberWithNumberOfFailedAttempts("GBR-XX-1", "catchCert")

      expect(certificate.documentNumber).toBe("GBR-XX-1");
      expect(certificate.status).toBe(DocumentStatuses.Draft);
      expect(certificate.numberOfFailedAttempts).toBe(2);
      expect(certificate.createdAt).toEqual(new Date("2019-07-10T08:26:06.939Z"));
      expect(certificate.documentUri).toBe("myTestId.pdf");
    })

    it('should return zero number of failed attempts if none found', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Draft,
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      await model.save()

      const certificate = await getCertificateByDocumentNumberWithNumberOfFailedAttempts("GBR-XX-1", "catchCert")

      expect(certificate.documentNumber).toBe("GBR-XX-1");
      expect(certificate.status).toBe(DocumentStatuses.Draft);
      expect(certificate.numberOfFailedAttempts).toBe(0);
      expect(certificate.createdAt).toEqual(new Date("2019-07-10T08:26:06.939Z"));
      expect(certificate.documentUri).toBe("myTestId.pdf");
    })

    it('should group matching results by createdAt', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Draft,
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      let failedOnlineCertificatesModel

      failedOnlineCertificatesModel = new FailedOnlineCertificates({
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Blocked,
        createdAt: "2019-07-10T08:26:06.939Z"
      })

      await failedOnlineCertificatesModel.save()

      failedOnlineCertificatesModel = new FailedOnlineCertificates({
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Blocked,
        createdAt: "2019-07-10T08:26:06.939Z"
      })

      await failedOnlineCertificatesModel.save()

      await model.save()

      const certificate = await getCertificateByDocumentNumberWithNumberOfFailedAttempts("GBR-XX-1", "catchCert")

      expect(certificate.documentNumber).toBe("GBR-XX-1");
      expect(certificate.status).toBe(DocumentStatuses.Draft);
      expect(certificate.numberOfFailedAttempts).toBe(1);
      expect(certificate.createdAt).toEqual(new Date("2019-07-10T08:26:06.939Z"));
      expect(certificate.documentUri).toBe("myTestId.pdf");
    })

    it('will return undefined if a document can not be found', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-XX-1",
        status: DocumentStatuses.Draft,
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      await model.save()

      const certificate = await getCertificateByDocumentNumberWithNumberOfFailedAttempts("GBR-XX-2", "catchCert")

      expect(certificate).toBeUndefined();
    })

    it('will not return a certificate with a status with duplicate documents', async () => {
      const _ = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-TEST-AFJ",
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      await _.save()

      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-TEST-AFJ",
        status: "COMPLETE",
        documentUri: "myTestId.pdf",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      })

      await model.save()

      const certificate = await getCertificateByDocumentNumberWithNumberOfFailedAttempts("GBR-TEST-AFJ", "catchCert")

      expect(certificate.status).toBe(DocumentStatuses.Complete);
    })

  });

  describe('updating certificates', () => {

    beforeEach(async () => {
      await DocumentModel.deleteMany({});
    });

    it('can update more than one property', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-TEST-AFJ",
        status: DocumentStatuses.Complete,
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      });

      const updatedProperties = {
        status: DocumentStatuses.Void,
        createdBy: "Jon"
      }

      await model.save();
      await upsertCertificate("GBR-TEST-AFJ", updatedProperties);

      const results: any = await DocumentModel.find();

      expect(results[0].status).toBe('VOID')
      expect(results[0].createdBy).toBe('Jon')
    });

    describe('When voiding a certificate', () => {
      it('will void a certificate if the status is not DRAFT', async () => {

        const model = new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Complete,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        });

        const updatedProperties = {
          status: DocumentStatuses.Void
        }

        await model.save();
        await upsertCertificate("GBR-TEST-AFJ", updatedProperties);

        const results: any = await DocumentModel.find();

        expect(results[0].status).toBe('VOID')

      });

      it('will not void a certificate if the status is LOCKED', async () => {
        await new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Locked,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        }).save();

        const result = await upsertCertificate("GBR-TEST-AFJ", { status: DocumentStatuses.Void });
        expect(result).toBeNull();

        const results: any = await DocumentModel.find();
        expect(results[0].status).toBe(DocumentStatuses.Locked);
      });
    });


    describe('When investigating a certificate', () => {
      it('will mark as investigated succesfully if the certificate is COMPLETE', async () => {
        const model = new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Complete,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        });

        const updatedProperties = {
          investigation: {
            investigator: "Mr. Bob",
            status: "STATUS"
          }
        }

        await model.save();
        await upsertCertificate("GBR-TEST-AFJ", updatedProperties);

        const results: any = await DocumentModel.find();

        expect(results[0].investigation).toStrictEqual({ investigator: "Mr. Bob", status: "STATUS" })
      });

      it('will mark as investigated succesfully if the certificate is PENDING', async () => {
        const model = new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Pending,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        });

        const updatedProperties = {
          investigation: {
            investigator: "Mr. Bob",
            status: "STATUS"
          }
        }

        await model.save();
        await upsertCertificate("GBR-TEST-AFJ", updatedProperties);

        const results: any = await DocumentModel.find();

        expect(results[0].investigation).toStrictEqual({ investigator: "Mr. Bob", status: "STATUS" })
      });

      it('will mark as investigated succesfully if the certificate is DRAFT', async () => {
        const model = new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Draft,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        });

        const updatedProperties = {
          investigation: {
            investigator: "Mr. Bob",
            status: "STATUS"
          }
        }

        await model.save();
        await upsertCertificate("GBR-TEST-AFJ", updatedProperties);

        const results: any = await DocumentModel.find();

        expect(results[0].investigation).toStrictEqual({ investigator: "Mr. Bob", status: "STATUS" })
      });

      it('will not mark as investigated a certificate if the status is LOCKED', async () => {
        await new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Locked,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        }).save();

        const updatedProperties = {
          investigation: {
            investigator: "Mr. Bob",
            status: "STATUS"
          }
        }

        const result = await upsertCertificate("GBR-TEST-AFJ", updatedProperties);
        expect(result).toBeNull();

        const results: any = await DocumentModel.find();
        expect(results[0].investigation).toBeUndefined();
      });

      it('will not mark as investigated a certificate if the status is VOID', async () => {
        await new DocumentModel({
          __t: 'catchCert',
          documentNumber: "GBR-TEST-AFJ",
          status: DocumentStatuses.Void,
          createdAt: "2019-07-10T08:26:06.939Z",
          createdBy: "Bob",
          createdByEmail: "foo@foo.com"
        }).save();

        const updatedProperties = {
          investigation: {
            investigator: "Mr. Bob",
            status: "STATUS"
          }
        }

        const result = await upsertCertificate("GBR-TEST-AFJ", updatedProperties);
        expect(result).toBeNull();

        const results: any = await DocumentModel.find();
        expect(results[0].investigation).toBeUndefined();
      });
    });

    it('can upsert properties', async () => {
      const model = new DocumentModel({
        __t: 'catchCert',
        documentNumber: "GBR-TEST-AFJ",
        status: DocumentStatuses.Complete,
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com"
      });

      const updatedProperties = {
        status: DocumentStatuses.Void,
        investigation: {
          investigator: "Mr. Bob",
          status: "STATUS"
        }
      }

      await model.save();
      await upsertCertificate("GBR-TEST-AFJ", updatedProperties);

      const results: any = await DocumentModel.find();

      expect(results[0].status).toBe('VOID')
      expect(results[0].investigation).toStrictEqual({ investigator: "Mr. Bob", status: "STATUS" })
    });

  });

  describe('fetching catch certificates for landings', () => {

    beforeEach(async () => {
      await DocumentModel.deleteMany({});
    });

    it('no results for empty array of landings', async () => {

      const catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({ landings: [] })

      expect(res).toHaveLength(0)

    })

    it('no results single catch cert non matching landings', async () => {

      const catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({ landings: [{ pln: 'WA2', dateLanded: '2019-07-10' }, { pln: 'WA1', dateLanded: '2019-07-11' }] })

      expect(res).toHaveLength(0)

    })

    it('single catch cert single landing', async () => {

      const catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({ landings: [{ pln: 'WA1', dateLanded: '2019-07-10' }] })

      expect(res).toHaveLength(1)

    })

    it('multiple catch certs', async () => {

      let catchCert

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC2",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({ landings: [{ pln: 'WA1', dateLanded: '2019-07-10' }] })

      expect(res).toHaveLength(2)

    })

    it('multiple catch certs multiple landings', async () => {

      let catchCert

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
                { vessel: "DAYBREAK", pln: "WA2", date: '2019-07-10', weight: 100 },
              ]
            },
            {
              speciesCode: "BOB",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
                { vessel: "DAYBREAK", pln: "WA2", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC2",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
                { vessel: "DAYBREAK", pln: "WA3", date: '2019-07-10', weight: 100 },
              ]
            },
            {
              speciesCode: "BOB",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-11', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({
        landings: [
          { pln: 'WA1', dateLanded: '2019-07-10' },
          { pln: 'WA1', dateLanded: '2019-07-11' },
          { pln: 'WA9', dateLanded: '2019-07-11' },
        ]
      })

      expect(res).toHaveLength(2)

    })

    it('multiple catch certs only one match', async () => {

      let catchCert

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC2",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA2", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({ landings: [{ pln: 'WA1', dateLanded: '2019-07-10' }] })

      expect(res).toHaveLength(1)

    })

    it('can handle dupliate landings by acting the same as if they were uniqued', async () => {

      let catchCert

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC2",
        status: "COMPLETE",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA2", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()


      const res = await getCatchCerts({ landings: [{ pln: 'WA1', dateLanded: '2019-07-10' }, { pln: 'WA1', dateLanded: '2019-07-10' }] })

      expect(res).toHaveLength(1)

    })

    it('getCatchCerts should return [] when there are landings and pln', async () => {
      const catchCert = new DocumentModel({
        __t: "catchCert",
        documentNumber: "CC1",
        createdAt: "2019-07-10T08:26:06.939Z",
        createdBy: "Bob",
        createdByEmail: "foo@foo.com",
        exportData: {
          products: [
            {
              speciesCode: "LBE",
              caughtBy: [
                { vessel: "DAYBREAK", pln: "WA1", date: '2019-07-10', weight: 100 },
              ]
            },
          ],
        }
      })
      await catchCert.save()

      const res = await getCatchCerts({ landings: [{ pln: 'WA1', dateLanded: '2019-07-10' }], pln: 'WA1' })
      expect(res).toHaveLength(0)
    })


  });

  describe('getCatchSubmissionStats', () => {

    beforeEach(async () => {
      await DocumentModel.deleteMany({});
    });

    const makeDoc = (documentNumber: string, catchSubmissionStatus: string, createdAt: string, documentType = 'catchCert', extra: object = {}, documentStatus: string = DocumentStatuses.Complete) =>
      new DocumentModel({
        __t: documentType,
        documentNumber,
        status: documentStatus,
        createdAt,
        createdBy: 'Test',
        createdByEmail: 'test@test.com',
        catchSubmission: { status: catchSubmissionStatus, ...extra },
        exportData: { products: [] },
      });

    it('returns successes and failures within the date range', async () => {
      await makeDoc('CC-SUCCESS-1', 'SUCCESS', '2024-01-15T10:00:00.000Z').save();
      await makeDoc('CC-SUCCESS-2', 'SUCCESS', '2024-01-20T10:00:00.000Z').save();
      await makeDoc('CC-FAILURE-1', 'FAILURE', '2024-01-18T10:00:00.000Z').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-01-01', '2024-01-31');

      expect(result.successes).toHaveLength(2);
      expect(result.failures).toHaveLength(1);

      const successNumbers = result.successes.map((d: any) => d.documentNumber);
      expect(successNumbers).toContain('CC-SUCCESS-1');
      expect(successNumbers).toContain('CC-SUCCESS-2');

      expect((result.failures[0] as any).documentNumber).toBe('CC-FAILURE-1');
    });

    it('returns successes and failures sorted by createdAt newest first', async () => {
      await makeDoc('CC-SORT-OLD', 'SUCCESS', '2024-09-01T10:00:00.000Z').save();
      await makeDoc('CC-SORT-NEW', 'SUCCESS', '2024-09-20T10:00:00.000Z').save();
      await makeDoc('CC-SORT-MID', 'SUCCESS', '2024-09-10T10:00:00.000Z').save();
      await makeDoc('CC-FSORT-OLD', 'FAILURE', '2024-09-02T10:00:00.000Z').save();
      await makeDoc('CC-FSORT-NEW', 'FAILURE', '2024-09-22T10:00:00.000Z').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-09-01', '2024-09-30');

      expect(result.successes.map((d: any) => d.documentNumber)).toEqual(['CC-SORT-NEW', 'CC-SORT-MID', 'CC-SORT-OLD']);
      expect(result.failures.map((d: any) => d.documentNumber)).toEqual(['CC-FSORT-NEW', 'CC-FSORT-OLD']);
    });

    it('only returns selected fields (documentNumber, createdAt, catchSubmission)', async () => {
      await makeDoc('CC-SELECT-1', 'SUCCESS', '2024-02-10T10:00:00.000Z', 'catchCert', { message: 'ok' }).save();

      const result = await getCatchSubmissionStats('catchCert', '2024-02-01', '2024-02-28');

      expect(result.successes).toHaveLength(1);
      const doc: any = result.successes[0];
      expect(doc.documentNumber).toBe('CC-SELECT-1');
      expect(doc.createdAt).toBeDefined();
      expect(doc.catchSubmission).toBeDefined();
      expect(doc.catchSubmission.status).toBe('SUCCESS');
      // Fields not in select should be absent
      expect(doc.createdBy).toBeUndefined();
    });

    it('excludes documents outside the date range', async () => {
      await makeDoc('CC-BEFORE', 'SUCCESS', '2024-03-01T00:00:00.000Z').save();
      await makeDoc('CC-AFTER', 'SUCCESS', '2024-03-31T23:59:59.999Z').save();
      await makeDoc('CC-WITHIN', 'SUCCESS', '2024-03-15T12:00:00.000Z').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-03-05', '2024-03-25');

      expect(result.successes).toHaveLength(1);
      expect((result.successes[0] as any).documentNumber).toBe('CC-WITHIN');
      expect(result.failures).toHaveLength(0);
    });

    it('returns empty arrays when no documents match', async () => {
      const result = await getCatchSubmissionStats('catchCert', '2024-06-01', '2024-06-30');

      expect(result.successes).toHaveLength(0);
      expect(result.failures).toHaveLength(0);
    });

    it('does not include documents with statuses other than SUCCESS or FAILURE', async () => {
      await makeDoc('CC-PENDING', 'PENDING', '2024-04-10T10:00:00.000Z').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-04-01', '2024-04-30');

      expect(result.successes).toHaveLength(0);
      expect(result.failures).toHaveLength(0);
    });

    it('returns successes and failures independently when only failures exist', async () => {
      await makeDoc('CC-FAIL-ONLY', 'FAILURE', '2024-05-10T10:00:00.000Z').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-05-01', '2024-05-31');

      expect(result.successes).toHaveLength(0);
      expect(result.failures).toHaveLength(1);
      expect((result.failures[0] as any).documentNumber).toBe('CC-FAIL-ONLY');
    });

    it('excludes documents with non-COMPLETE document status', async () => {
      await makeDoc('CC-DRAFT', 'SUCCESS', '2024-07-10T10:00:00.000Z', 'catchCert', {}, DocumentStatuses.Draft).save();
      await makeDoc('CC-PENDING', 'SUCCESS', '2024-07-10T10:00:00.000Z', 'catchCert', {}, DocumentStatuses.Pending).save();
      await makeDoc('CC-VOID', 'SUCCESS', '2024-07-10T10:00:00.000Z', 'catchCert', {}, DocumentStatuses.Void).save();
      await makeDoc('CC-COMPLETE', 'SUCCESS', '2024-07-10T10:00:00.000Z', 'catchCert', {}, DocumentStatuses.Complete).save();

      const result = await getCatchSubmissionStats('catchCert', '2024-07-01', '2024-07-31');

      expect(result.successes).toHaveLength(1);
      expect((result.successes[0] as any).documentNumber).toBe('CC-COMPLETE');
    });

    it('excludes documents of a different documentType', async () => {
      await makeDoc('CC-WRONG-TYPE', 'SUCCESS', '2024-07-10T10:00:00.000Z', 'storageDocument').save();
      await makeDoc('CC-RIGHT-TYPE', 'SUCCESS', '2024-07-10T10:00:00.000Z', 'catchCert').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-07-01', '2024-07-31');

      expect(result.successes).toHaveLength(1);
      expect((result.successes[0] as any).documentNumber).toBe('CC-RIGHT-TYPE');
    });

    it('includes documents created later in the day on dateTo (not just midnight)', async () => {
      await makeDoc('CC-DATETO-MIDNIGHT', 'SUCCESS', '2024-08-31T00:00:00.000Z').save();
      await makeDoc('CC-DATETO-MIDDAY', 'SUCCESS', '2024-08-31T12:30:00.000Z').save();
      await makeDoc('CC-DATETO-END-OF-DAY', 'SUCCESS', '2024-08-31T23:59:59.999Z').save();
      await makeDoc('CC-DATETO-AFTER', 'SUCCESS', '2024-09-01T00:00:00.000Z').save();

      const result = await getCatchSubmissionStats('catchCert', '2024-08-01', '2024-08-31');

      expect(result.successes).toHaveLength(3);
      const successNumbers = result.successes.map((d: any) => d.documentNumber);
      expect(successNumbers).toContain('CC-DATETO-MIDNIGHT');
      expect(successNumbers).toContain('CC-DATETO-MIDDAY');
      expect(successNumbers).toContain('CC-DATETO-END-OF-DAY');
      expect(successNumbers).not.toContain('CC-DATETO-AFTER');
    });

  });

});


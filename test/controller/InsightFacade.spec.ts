import {
	IInsightFacade,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives } from "../TestUtil";
import { loadTestQuery } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade", function () {
	let facade: IInsightFacade;

	// Declare datasets used in tests. You should add more datasets like this!
	let sections: string;
	let zoolSections: string;
	let invalidSections: string;
	let emptySections: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");
		zoolSections = await getContentFromArchives("courses.zip");
		invalidSections = await getContentFromArchives("zool_courses.zip");
		emptySections = await getContentFromArchives("empty.zip");

		// Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	describe("RemoveDataset", function () {
		beforeEach(function () {
			// This section resets the insightFacade instance
			// This runs before each test
			facade = new InsightFacade();
		});

		afterEach(async function () {
			// This section resets the data directory (removing any cached data)
			// This runs after each test, which should make each test independent of the previous one
			await clearDisk();
		});

		it("should reject with an removing empty dataset id", async function () {
			try {
				await facade.removeDataset("");
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject with removing an underscore id", async function () {
			try {
				await facade.addDataset("sections", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should not have thrown above.");
			}

			try {
				await facade.removeDataset("_9a");
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject with an spaces id ", async function () {
			try {
				await facade.addDataset("sections", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should not have thrown above.");
			}

			try {
				await facade.removeDataset("    ");
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject with valid id but not found remove", async function () {
			try {
				await facade.removeDataset("abcd1234");
			} catch (err) {
				return expect(err).to.be.instanceOf(NotFoundError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should not reject with removing one valid dataset", async function () {
			try {
				await facade.addDataset("sect ions", sections, InsightDatasetKind.Sections);
				await facade.addDataset("sections2", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should not have thrown above.");
			}
			let id;
			try {
				id = await facade.removeDataset("sect ions");
			} catch (err) {
				return expect.fail("Should not have thrown above.");
			}
			return expect(id).to.be.equal("sect ions");
		});

		it("should not reject with added valid id and remove both", async function () {
			try {
				await facade.addDataset("sections2", sections, InsightDatasetKind.Sections);
				await facade.addDataset("sections3", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should not have thrown above.");
			}
			const ret1 = facade.removeDataset("sections2");
			const ret2 = facade.removeDataset("sections3");

			return Promise.all([
				expect(ret1).to.eventually.to.be.equal("sections2"),
				expect(ret2).to.eventually.to.be.equal("sections3"),
			]);
		});

		it("should reject removing twice", async function () {
			try {
				await facade.addDataset("sections", sections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should not have thrown above.");
			}

			try {
				await facade.removeDataset("sections");
				await facade.removeDataset("sections");
			} catch (err) {
				return expect(err).to.be.instanceOf(NotFoundError);
			}
			return expect.fail("Should have thrown above.");
		});
	});

	describe("ListDataset", function () {
		beforeEach(function () {
			facade = new InsightFacade();
		});

		afterEach(async function () {
			await clearDisk();
		});

		it("should return sample array", async function () {
			await facade.addDataset("sections1", sections, InsightDatasetKind.Sections);
			await facade.addDataset("zoolsections", zoolSections, InsightDatasetKind.Sections);

			const ret = facade.listDatasets();
			// change ret into const as the value never reassigned

			// check if ids are same, InsightDataset.
			const LENGTH = 2;
			return Promise.all([
				expect(ret).to.eventually.to.deep.include({
					id: "zoolsections",
					kind: InsightDatasetKind.Sections,
					numRows: 36,
				}),
				expect(ret).to.eventually.to.deep.include({
					id: "sections1",
					kind: InsightDatasetKind.Sections,
					numRows: 64612,
				}),
				expect(ret).to.eventually.to.have.lengthOf(LENGTH),
			]);
		});
	});

	describe("AddDataset", function () {
		beforeEach(function () {
			// This section resets the insightFacade instance
			// This runs before each test
			facade = new InsightFacade();
		});

		afterEach(async function () {
			// This section resets the data directory (removing any cached data)
			// This runs after each test, which should make each test independent of the previous one
			await clearDisk();
		});

		it("should reject with an adding empty dataset id", async function () {
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject with an adding empty dataset", async function () {
			try {
				await facade.addDataset("empty", emptySections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject adding rooms", async function () {
			try {
				await facade.addDataset("sections", zoolSections, InsightDatasetKind.Rooms);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should not reject space", async function () {
			let ret;
			try {
				ret = await facade.addDataset("secti ons", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should have thrown above.");
			}
			return expect(ret).have.members(["secti ons"]);
		});

		it("should reject with invalid dataset (not named courses)", async function () {
			try {
				await facade.addDataset("wrongCourse", invalidSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject with dataset id with underscore", async function () {
			try {
				await facade.addDataset("_abc123___", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should reject with dataset id with only spaces", async function () {
			try {
				await facade.addDataset("   ", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		it("should not reject with valid dataset id no underscore", async function () {
			let ret;
			try {
				ret = await facade.addDataset("abc1234", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should have not thrown.");
			}
			return expect(ret).have.members(["abc1234"]);
		});

		it("should not fail on repeated addition of different dataset id", async function () {
			try {
				await facade.addDataset("faced1234", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should have not thrown above.");
			}
			let ret;

			try {
				ret = await facade.addDataset("gg1234", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should have thrown above.");
			}

			return expect(ret).have.members(["faced1234", "gg1234"]);
		});

		it("should fail on repeated addition of same dataset id", async function () {
			// I removed ret here, as the value never used
			try {
				await facade.addDataset("faced1234", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect.fail("Should have not thrown above.");
			}
			try {
				await facade.addDataset("faced1234", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});
	});

	describe("PerformQuery", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<any> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[];
			try {
				result = await facade.performQuery(input);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				} else {
					if (expected === "InsightError") {
						return expect(err).to.be.instanceOf(InsightError);
					} else if (expected === "ResultTooLargeError") {
						return expect(err).to.be.instanceOf(ResultTooLargeError);
					}
				}
				expect.fail("expected is not one of InsightError and ResultTooLargeError");
			}

			if (errorExpected) {
				expect.fail("performQuery resolved when it should have rejected with ${expected}");
			}

			return expect(result).to.have.deep.members(expected);
		}

		before(async function () {
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
				facade.addDataset("zool", zoolSections, InsightDatasetKind.Sections),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		// Examples demonstrating how to test performQuery using the JSON Test Queries.
		// The relative path to the query file must be given in square brackets.
		it("[valid/simple.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		// throws result too large
		it("[invalid/mult_db.json] Too much results", checkQuery);

		it("[invalid/ne_db_name.json] Dataset name does not exist", checkQuery);

		it("[invalid/mult_db_references.json] References to multiple databases", checkQuery);

		it("[invalid/invalid_wildcard.json] Invalid use of wildcards", checkQuery);

		it("[invalid/invalid_type.json] Invalid Type", checkQuery);

		it("[invalid/invalid_query_string_and.json] Invalid Query String AND", checkQuery);

		it("[invalid/invalid_order_key.json] Invalid Order Key in OPTIONS", checkQuery);

		it("[invalid/invalid_keyerror.json] Invalid Key Error, should be number but string", checkQuery);

		it("[invalid/empty_columns.json] Empty COLUMNS", checkQuery);

		it("[invalid/not_enough_keys.json] Not enough keys when using MCOMPARATOR", checkQuery);

		it("[invalid/empty_or.json] Empty OR, not enough keys using LOGIC", checkQuery);

		it("[invalid/invalid_object.json] Empty NOT", checkQuery);

		it("[invalid/missingOptions.json] Missing OPTIONS", checkQuery);

		it("[invalid/invalidISKeyTypeMfield.json] Invalid use of mfield for IS", checkQuery);

		it("[invalid/invalidKeytypeForMCOMPARATOR.json] Invalid use of mcomparator using sfield", checkQuery);

		it("[invalid/invalidUnderscore.json] Invalid underscore for key", checkQuery);

		it("[invalid/gtHas0Keys.json] GT has 0 keys", checkQuery);

		it("[invalid/gtHas2Keys.json] GT has 2 keys", checkQuery);

		it("[invalid/whereMustBeObject.json] Where must be object", checkQuery);

		it("[invalid/multipleISWithDifferentKeys.json] Multiple IS keys different", checkQuery);

		it("[valid/duplicate_options.json] Invalid Key Error, should be number but string", checkQuery);

		it("[valid/singleAsterikWildcard.json] Singel Asterik is valid", checkQuery);
		it("[valid/validUseOfNOT.json] Valid use of NOT", checkQuery);

		it("[valid/doubleAsterik.json] Double asterik without characters", checkQuery);

		it("[valid/wildcard_valid.json] Wild Card Valid", checkQuery);

		it("[valid/noresults.json] Empty Result Valid", checkQuery);
		it("[valid/fail_pass_usage.json] Fail Pass Usage", checkQuery);

		it("[valid/yearAuditOrderByTitleUsage.json] Audit Year Usage", checkQuery);

		it("[valid/validOneEntryToLOGIC.json] Audit Year Usage", checkQuery);

		it("[valid/validOneEntryToLOGICAND.json] Audit Year Usage", checkQuery);

		it("[valid/threeEntriesInOR.json] Three OR entries", checkQuery);

		it("[valid/threeEntitiesAnd.json] Three AND entries", checkQuery);

		it("[valid/multipleIS.json] Multiple IS entries", checkQuery);

		it("[invalid/multipleWHEREDifferentKeys.json] Multiple WHERE entries", checkQuery);
		it("[invalid/emptyOrJson.json] Multiple WHERE entries", checkQuery);

		it("[invalid/LT0keys.json] 0 LT keys", checkQuery);
		it("[invalid/LT2keys.json] 2 LT keys ", checkQuery);

		it("[invalid/eQ0keys.json] 0 EQ keys", checkQuery);
		it("[invalid/eQ2keys.json] 2 EQ keys ", checkQuery);

		it("[valid/orderofoptions.json] order of OPTIONS ", checkQuery);

		it("[valid/usingSectionsTitle.json] order of OPTIONS ", checkQuery);

		it("[invalid/is2key.json] is 2 keys ", checkQuery);
		it("[invalid/is0key.json] IS 0 key ", checkQuery);
		it("[valid/differentdataset.json] Different dataset valid", checkQuery);
		it("[valid/nestedAND.json] Nested AND no ORDER valid", checkQuery);

		it("[invalid/lowercasewhere.json] lower case where", checkQuery);

		it("[invalid/andmustbearray.json] and non array", checkQuery);
		it("[invalid/ormustbearray.json] or non array", checkQuery);
		it("[invalid/andemptyjsonarray.json] and with empty json 1 entry", checkQuery);

		it("[invalid/invalidGTkeytype.json] invalid gt key type", checkQuery);

		it("[invalid/invalidLTkeytype.json] invalid lt key type", checkQuery);

		it("[invalid/invalidkeyincolumns.json] and with empty json 1 entry", checkQuery);
		it("[invalid/orderkeyinvalid.json] order key invalid d", checkQuery);

		it("[invalid/invalidfilterkey.json] filter key invalid", checkQuery);

		it("[valid/ordercolumnsswapped.json] order columns order swapped", checkQuery);
		it("[valid/orandnested.json] or and nested", checkQuery);
		it("[valid/andornested.json] and or nested", checkQuery);
		it("[valid/orornested.json] or or nested", checkQuery);
		it("[valid/nestedNOT.json] not inner nested", checkQuery);
		it("[valid/outernestedNOT.json] not outer nested", checkQuery);
		it("[invalid/optionsmustbeobject.json] optins invalid object", checkQuery);
		it("[invalid/optionsmissingcolumns.json] no COLUMNS", checkQuery);
		it("[invalid/eqmustbeobject.json] eq must be object", checkQuery);

		it("[invalid/dbdoesnotexist.json] db doesnt exist", checkQuery);
		it("[invalid/notmustbeobject.json] not is not object", checkQuery);
		it("[invalid/invalidobjectkey.json] invalid json in columns", checkQuery);

		it("[valid/notnotnested.json] not not nested", checkQuery);

		it("[invalid/notisempty.json] invalid json in columns", checkQuery);
		it("[invalid/emptyorder.json] empty order", checkQuery);

		it("[invalid/titlecamel.json] title camel case", checkQuery);
	});
});

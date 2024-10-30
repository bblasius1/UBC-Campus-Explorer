import {
	IInsightFacade,
	InsightDatasetKind,
	InsightDataset,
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

	// blasius dataset
	let CPSC110MissingField: string;
	let CPSC110NoSections: string;
	let CPSC110NotInCoursesFolder: string;
	let CPSC110Valid: string;
	let CPSCS1Invalid: string;
	let CPSCSValid: string;
	let EmptyZip: string;

	// Room dataset
	let campus: string;
	let SWINGInvalid: string;
	let lasr: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");
		zoolSections = await getContentFromArchives("courses.zip");
		invalidSections = await getContentFromArchives("zool_courses.zip");
		emptySections = await getContentFromArchives("empty.zip");

		// blasius

		CPSC110MissingField = await getContentFromArchives("CPSC110MissingField.zip");
		CPSC110NoSections = await getContentFromArchives("CPSC110NoSections.zip");
		CPSC110NotInCoursesFolder = await getContentFromArchives("CPSC110NotInCoursesFolder.zip");
		CPSC110Valid = await getContentFromArchives("CPSC110Valid.zip");
		CPSCS1Invalid = await getContentFromArchives("CPSCS1Invalid.zip");
		CPSCSValid = await getContentFromArchives("CPSCSvalid.zip");
		EmptyZip = await getContentFromArchives("EmptyBlasius.zip");

		campus = await getContentFromArchives("campus.zip");
		SWINGInvalid = await getContentFromArchives("SWINGWrongAddress.zip");
		lasr = await getContentFromArchives("forLASR.zip");
		// Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	describe("AddRoom", function () {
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

		// happy case
		it("should accept no SWING", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", SWINGInvalid, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["Data 1"]);
				// const expected = ["Data 1"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 1 campus", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", campus, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["Data 1"]);
				// const expected = ["Data 1"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 1 LASR 6 room", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", lasr, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["Data 1"]);
				// const expected = ["Data 1"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 1 campus 1 section", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", campus, InsightDatasetKind.Rooms);
				result = await facade.addDataset("Data 2", zoolSections, InsightDatasetKind.Sections);
				expect(result).to.have.members(["Data 1", "Data 2"]);
				// const expected = ["Data 1"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		// sad case

		it("should reject section signed room", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 2", zoolSections, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["Data 1", "Data 2"]);
				// const expected = ["Data 1"];
				// expect(result).to.deep.equal(expected);
				expect.fail("shoud throw error");
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
		});
	});
	describe("CachingProgress", function () {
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

		it("should accept 2 data with room", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", zoolSections, InsightDatasetKind.Sections);
				result = await facade.addDataset("Data 2", campus, InsightDatasetKind.Rooms);
				const newFacade: IInsightFacade = new InsightFacade();
				await newFacade.removeDataset("Data 2");
				result = await newFacade.addDataset("Data 3", campus, InsightDatasetKind.Rooms);
				const expected = ["Data 1", "Data 3"];
				expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 2 data differernt caching", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", zoolSections, InsightDatasetKind.Sections);
				result = await facade.addDataset("Data 2", campus, InsightDatasetKind.Rooms);
				const newFacade: IInsightFacade = new InsightFacade();
				await newFacade.removeDataset("Data 1");
				result = await newFacade.addDataset("Data 3", zoolSections, InsightDatasetKind.Sections);
				const newNewFacade: IInsightFacade = new InsightFacade();
				result = await newNewFacade.addDataset("Data 4", campus, InsightDatasetKind.Rooms);
				const expected = ["Data 2", "Data 3", "Data 4"];
				expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});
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
			} catch {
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
			} catch {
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
			} catch {
				return expect.fail("Should not have thrown above.");
			}
			let id;
			try {
				id = await facade.removeDataset("sect ions");
			} catch {
				return expect.fail("Should not have thrown above.");
			}
			return expect(id).to.be.equal("sect ions");
		});

		it("should not reject with added valid id and remove both", async function () {
			try {
				await facade.addDataset("sections2", sections, InsightDatasetKind.Sections);
				await facade.addDataset("sections3", zoolSections, InsightDatasetKind.Sections);
			} catch {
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
			} catch {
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

		// blasius

		// happy case
		it("normal", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				const result = await facade.removeDataset("Data 1");
				expect(result).to.equal("Data 1");
				expect(result).to.not.equal("Data 2");
			} catch {
				expect.fail("should not throw error");
			}
		});

		it("Interleave twice", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 1");
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				const result = await facade.removeDataset("Data 1");
				expect(result).to.equal("Data 1");
				expect(result).to.not.equal("Data 2");
			} catch {
				expect.fail("should not throw error");
			}
		});

		it("Interleave twice, diff id", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				const result1 = await facade.removeDataset("Data 1");
				expect(result1).to.equal("Data 1");
				expect(result1).to.not.equal("Data 2");
				await facade.addDataset("Data 2", CPSCSValid, InsightDatasetKind.Sections);
				const result2 = await facade.removeDataset("Data 2");
				expect(result2).to.equal("Data 2");
				expect(result2).to.not.equal("Data 1");
			} catch {
				expect.fail("should not throw error");
			}
		});

		it("straight add twice, remove twice", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.addDataset("Data 2", CPSCSValid, InsightDatasetKind.Sections);
				const result2 = await facade.removeDataset("Data 2");
				expect(result2).to.equal("Data 2");
				expect(result2).to.not.equal("Data 1");
				const result1 = await facade.removeDataset("Data 1");
				expect(result1).to.equal("Data 1");
				expect(result1).to.not.equal("Data 2");
			} catch {
				expect.fail("should not throw error");
			}
		});

		// sad case
		it("Id valid, but not same", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 2");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(NotFoundError);
			}
		});

		it("Id an underscore", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("_");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("Id contains underscore", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("Data_2");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("just empty string", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("just whitespace", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset(" ");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("Id valid, but remove twice", async function () {
			try {
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 1");
				await facade.removeDataset("Data 1");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(NotFoundError);
			}
		});

		it("Id valid, but none added yet", async function () {
			try {
				await facade.removeDataset("Data 1");
				expect.fail("Should have thrown");
			} catch (err) {
				expect(err).to.be.instanceOf(NotFoundError);
			}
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

		// blasius

		it("No datasets added", async function () {
			try {
				let insightDatasetArray: InsightDataset[] = [];
				insightDatasetArray = await facade.listDatasets();
				expect(insightDatasetArray).to.be.lengthOf(0);
			} catch {
				expect.fail("Should not throw any error");
			}
		});

		it("Add 1", async function () {
			try {
				let insightDatasetArray: InsightDataset[] = [];
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				insightDatasetArray = await facade.listDatasets();
				expect(insightDatasetArray).to.be.lengthOf(1);
				expect(insightDatasetArray[0].id).to.be.equal("Data 1");
				expect(insightDatasetArray[0].id).to.not.be.equal("Data 2");
				expect(insightDatasetArray[0].kind).to.be.equal(InsightDatasetKind.Sections);
			} catch {
				expect.fail("Should not throw any error");
			}
		});

		it("Add 2", async function () {
			try {
				let insightDatasetArray: InsightDataset[] = [];
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.addDataset("Data 2", sections, InsightDatasetKind.Sections);
				insightDatasetArray = await facade.listDatasets();
				const expectedLength = 2;
				expect(insightDatasetArray).to.be.lengthOf(expectedLength);
				expect(insightDatasetArray[0].id).to.be.equal("Data 1");
				expect(insightDatasetArray[0].id).to.not.be.equal("Data 2");
				expect(insightDatasetArray[0].kind).to.be.equal(InsightDatasetKind.Sections);
				expect(insightDatasetArray[1].id).to.be.equal("Data 2");
				expect(insightDatasetArray[1].id).to.not.be.equal("Data 1");
				expect(insightDatasetArray[1].kind).to.be.equal(InsightDatasetKind.Sections);
			} catch {
				expect.fail("Should not throw any error");
			}
		});

		it("Add 2, remove 2", async function () {
			try {
				let insightDatasetArray: InsightDataset[] = [];
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.addDataset("Data 2", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 1");
				await facade.removeDataset("Data 2");
				insightDatasetArray = await facade.listDatasets();
				expect(insightDatasetArray).to.be.lengthOf(0);
			} catch {
				expect.fail("Should not throw any error");
			}
		});

		it("Add 2, remove 1", async function () {
			try {
				let insightDatasetArray: InsightDataset[] = [];
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.addDataset("Data 2", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 1");
				insightDatasetArray = await facade.listDatasets();
				expect(insightDatasetArray).to.be.lengthOf(1);
				expect(insightDatasetArray[0].id).to.be.equal("Data 2");
				expect(insightDatasetArray[0].id).to.not.be.equal("Data 1");
				expect(insightDatasetArray[0].kind).to.be.equal(InsightDatasetKind.Sections);
			} catch {
				expect.fail("Should not throw any error");
			}
		});

		it("Add, remove, interleave", async function () {
			try {
				let insightDatasetArray: InsightDataset[] = [];
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 1");
				insightDatasetArray = await facade.listDatasets();
				expect(insightDatasetArray).to.be.lengthOf(0);
				await facade.addDataset("Data 2", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("Data 2");
				insightDatasetArray = await facade.listDatasets();
				expect(insightDatasetArray).to.be.lengthOf(0);
			} catch {
				expect.fail("Should not throw any error");
			}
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
			} catch {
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
			} catch {
				return expect.fail("Should have not thrown.");
			}
			return expect(ret).have.members(["abc1234"]);
		});

		it("should not fail on repeated addition of different dataset id", async function () {
			try {
				await facade.addDataset("faced1234", zoolSections, InsightDatasetKind.Sections);
			} catch {
				return expect.fail("Should have not thrown above.");
			}
			let ret;

			try {
				ret = await facade.addDataset("gg1234", zoolSections, InsightDatasetKind.Sections);
			} catch {
				return expect.fail("Should have thrown above.");
			}

			return expect(ret).have.members(["faced1234", "gg1234"]);
		});

		it("should fail on repeated addition of same dataset id", async function () {
			// I removed ret here, as the value never used
			try {
				await facade.addDataset("faced1234", zoolSections, InsightDatasetKind.Sections);
			} catch {
				return expect.fail("Should have not thrown above.");
			}
			try {
				await facade.addDataset("faced1234", zoolSections, InsightDatasetKind.Sections);
			} catch (err) {
				return expect(err).to.be.instanceOf(InsightError);
			}
			return expect.fail("Should have thrown above.");
		});

		// blasius

		it("should reject with an empty dataset id", async function () {
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above.");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an underscore dataset id", async function () {
			try {
				await facade.addDataset("_", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above.");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with underscore contained dataset id", async function () {
			try {
				await facade.addDataset("Data_1", CPSCSValid, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above.");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with whitespace only dataset id", async function () {
			try {
				await facade.addDataset("_", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above.");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with same id twice", async function () {
			try {
				await facade.addDataset("Data 1", CPSC110Valid, InsightDatasetKind.Sections);
				await facade.addDataset("Data 1", CPSC110Valid, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above.");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with same id twice, diff sections", async function () {
			try {
				await facade.addDataset("Data 1", sections, InsightDatasetKind.Sections);
				await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above.");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		// Happy case, for ID

		it("should accept 1 data", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				expect(result).to.have.members(["Data 1"]);
				// const expected = ["Data 1"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 2 datasets addition continously, different datasets", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", sections, InsightDatasetKind.Sections);
				result = await facade.addDataset("Data 2", CPSCSValid, InsightDatasetKind.Sections);
				expect(result).to.have.members(["Data 1", "Data 2"]);
				// const expected = ["Data 1", "Data 2"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 2 data continously, same datasets", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", CPSCSValid, InsightDatasetKind.Sections);
				result = await facade.addDataset("Data 2", CPSCSValid, InsightDatasetKind.Sections);
				expect(result).to.have.members(["Data 1", "Data 2"]);
				// const expected = ["Data 1", "Data 2"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		it("should accept 3 data", async function () {
			let result: string[];
			try {
				result = await facade.addDataset("Data 1", sections, InsightDatasetKind.Sections);
				result = await facade.addDataset("Data 2", CPSCSValid, InsightDatasetKind.Sections);
				result = await facade.addDataset("Data 3", CPSC110Valid, InsightDatasetKind.Sections);
				expect(result).to.have.members(["Data 1", "Data 2", "Data 3"]);
				// const expected = ["Data 1", "Data 2"];
				// expect(result).to.deep.equal(expected);
			} catch {
				expect.fail("shoud not throw error");
			}
		});

		// sad case for sections
		it("section missing some field", async function () {
			try {
				await facade.addDataset("Data 1", CPSC110MissingField, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("Has no sections", async function () {
			try {
				await facade.addDataset("Data 1", CPSC110NoSections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("is not in courses folder", async function () {
			try {
				await facade.addDataset("Data 1", CPSC110NotInCoursesFolder, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("it has one course invalid", async function () {
			try {
				await facade.addDataset("Data 1", CPSCS1Invalid, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("it is empty", async function () {
			try {
				await facade.addDataset("Data 1", EmptyZip, InsightDatasetKind.Sections);
				expect.fail("Should have thrown above");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
	});

	describe.only("PerformQueryRooms", function () {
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
			expect(result).to.deep.equal(expected);
		}
		before(async function () {
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("rooms", campus, InsightDatasetKind.Rooms),
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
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

		it("[roomsvalid/gTISwildcardwitheverything.json] gt wildcard and apply, group valid", checkQuery);
		it("[roomsvalid/emptyapply.json] empty apply ", checkQuery);
		it("[roomsvalid/notransformationsvalid.json] no transformations should be valid", checkQuery);
		it("[roomsvalid/sumdoubleorderkey.json] double order keys and sum", checkQuery);
		it("[roomsvalid/doublecounts.json] double counts with string and numbers", checkQuery);
		it("[roomsvalid/fourkeysavg.json]using average with four keys", checkQuery);
		it("[roomsvalid/downmultikey.json] down with multiple keys", checkQuery);
		it("[roomsvalid/normalordering.json] single ordering key no direction", checkQuery);
		it("[roomsvalid/lotsofkeys.json] many grouping", checkQuery);

		// INVALID
		it("[roomsinvalid/ORDERkeysmustbeinCOLUMNS.json]order keys must be in columns", checkQuery);
		it("[roomsinvalid/applymustbearray.json] transformations missing apply", checkQuery);
		it("[roomsinvalid/columnstransformation.json] columns and transformation", checkQuery);
		it("[roomsinvalid/emptyorder.json] order is empty", checkQuery);
		it("[roomsinvalid/groupmustbearray.json] groups must be array", checkQuery);
		it("[roomsinvalid/groupsempty.json] groups is empty", checkQuery);
		it("[roomsinvalid/invaliddirection.json] invalid direction", checkQuery);
		it("[roomsinvalid/invalidkeyincolumnsorder.json] invalid key in columns ", checkQuery);
		it("[roomsinvalid/missingdir.json] dir is missing", checkQuery);
		it("[roomsinvalid/missingorderkeys.json] order keys are misssing", checkQuery);
		it("[roomsinvalid/orderkeysmustbeincolumns-3.json] order keys must be in columns", checkQuery);
		it("[roomsinvalid/orderkeysnotarray.json] order keys not in array", checkQuery);
		it("[roomsinvalid/TRANSFORMATIONSmissingAPPLY.json] no apply in trnasofmrations", checkQuery);
		it("[roomsinvalid/TRANSFORMATIONSmissingGROUP.json] no group in transformation", checkQuery);
		it("[roomsinvalid/invalidkeytypesum.json] invalid key type", checkQuery);

		it("[roomsinvalid/maxwithstring.json] invalid key type for max", checkQuery);
		it("[roomsinvalid/minwithstring.json] invalid key type for min", checkQuery);
		it("[roomsinvalid/sumwithstring.json] invalid key type for sum", checkQuery);
		it("[roomsinvalid/avgwithstring.json] invalid key type for avg", checkQuery);

		it("[roomsinvalid/roomsandsections.json] referencing rooms and sections", checkQuery);
		it("[roomsinvalid/maxlowercase.json] xdd keys must be in columns", checkQuery);

		it("[invalid/extraOrderKey.json] too many keys in order", checkQuery);
		it("[invalid/duplicateApplyKey.json] duplicate keys in apply", checkQuery);
		it("[invalid/extraTransformationKey.json] order keys must be in columns", checkQuery);
		it("[invalid/invalidOptionsKey.json] order keys must be xd columns", checkQuery);
		it("[roomsinvalid/underscorebad.json] nbad underscore", checkQuery);
		it("[roomsinvalid/badgroup.json] nbad underscore", checkQuery);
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
			// const order : string | undefined = (input as any).OPTIONS.ORDER;
			// if (order !== undefined) {
			// 	expect(result).to.have.deep.members(expected);
			// 	return checkOrder(expected, result, order);
			// }
			return expect(result).to.have.deep.members(expected);
		}
		// function checkOrder(result: InsightResult[], expected: InsightResult[], order: keyof InsightResult) {
		// 	// extract only the relevant field, expected should be already ordered
		// 	const orderFieldResult = result.map((item) => item[order]);
		// 	const orderFieldExpected = expected.map((item) => item[order]);

		// 	//compare if they are ordered properly, other fields dont matter tie breaker
		// 	return expect(orderFieldResult).to.deep.equal(orderFieldExpected);
		// }

		before(async function () {
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
				facade.addDataset("zool", zoolSections, InsightDatasetKind.Sections),
				facade.addDataset("rooms", campus, InsightDatasetKind.Rooms),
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

		// // Examples demonstrating how to test performQuery using the JSON Test Queries.
		// // The relative path to the query file must be given in square brackets.
		it("[valid/simple.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		// throws result too large
		it("[invalid/mult_db.json] Too much results", checkQuery);
		it("[roomsvalid/noordering.json] using sections dataset, no order keys", checkQuery);
		it("[roomsvalid/fourapplydoublegroup.json] four apply functions grouped by two", checkQuery);
		it("[roomsvalid/minuse.json] minimum", checkQuery);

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

		it("[valid/duplicate_options.json] valid Sectiosn Valid", checkQuery);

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

		it("[valid/usingSectionsTitle.json] using sections title ", checkQuery);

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

		// blasius test query
		it("[valid/wildcards,LeftSided.json] wildcards, LeftSided", checkQuery);
		it("[valid/wildcards,RightSided.json] wildcards, RightSided", checkQuery);
		it("[valid/wildcards,TwoSided.json] wildcards,Two Sided", checkQuery);
		it("[valid/noSpecifiedOrder.json] No specified order", checkQuery);
		it("[valid/usingIs,AndWildcard.json] using is and wildcard", checkQuery);
		it("[valid/wildcardSuper.json] Only asterisk", checkQuery);
		it("[valid/valid-ComparisonOnlyOneFilterListAnd.json] valid-Comparison Only One Filter List And", checkQuery);
		it("[valid/valid-ComparisonOnlyOneFilterList.json] valid-Comparison Only One Filter List", checkQuery);
		it("[valid/valid-SwapWhereOptions.json] valid-Swap Where Options", checkQuery);
		it("[valid/valid,ButNoResult.json] valid,But No Result", checkQuery);

		// check for each identifier

		it("[valid/sectionAuditNumber.json] section audit number", checkQuery);
		it("[valid/sectionFailNumber.json] section Fail number", checkQuery);
		it("[valid/sectionPassNumber.json] section pass number", checkQuery);
		it("[valid/yearNumber.json] Year number", checkQuery);
		it("[valid/titleString.json] Title string", checkQuery);
		it("[valid/uuidString.json] uuidString", checkQuery);

		// invalid
		it("[invalid/edgeCase5001.json] Edge Case 5001", checkQuery);
		it("[invalid/edgeCase5002,TooLarge.json] Edge Case 5002", checkQuery);
		it("[invalid/caseMoreThan5000,TooLarge.json] Case more than 5000, too large", checkQuery);
		it("[invalid/wildcards,AsteriskInTheMiddle.json] Wildcards, asterisk in the middle", checkQuery);
		it("[invalid/orderNotInColumns.json] Order not in columns", checkQuery);
		it("[invalid/columnDifferentDatasets.json] olumn Different Datasets", checkQuery);
		it("[invalid/columnDifferentDatasets (1).json] column Different Datasets (1)", checkQuery);
		it("[invalid/columnEmpty.json] column empty", checkQuery);
		it("[invalid/orderDifferentFromColumns.json] order different from columns", checkQuery);
		it("[invalid/datasetsIsNotAddedYet.json] data set is not added yet", checkQuery);
		it("[invalid/queryMoreThanOneDataset.json] query More Than One Dataset", checkQuery);
		it("[invalid/refersTo3Datasets.json] refers to 3 datasets", checkQuery);
		it("[invalid/noDatasetsName.json] no dataset name", checkQuery);
		it("[invalid/ltButUsingString.json] lt But Using String", checkQuery);
		it("[invalid/gtButUsingString.json] gt But Using String", checkQuery);
		it("[invalid/avgButUsingIs.json] avg But Using Is", checkQuery);
		it("[invalid/validKeySection,DifferentDataType.json] valid Key Section, Different Data Type", checkQuery);
		it("[invalid/keySectionNameNotValid.json] key Section Name Not Valid", checkQuery);
		it("[invalid/invalidKeyFilterId(Space).json] invalid Key Filter Id (Space)", checkQuery);
		it("[invalid/invalidKeyFilterOn.json] invalid Key Filter On", checkQuery);
		it("[invalid/invalid-NoColumns.json] invalid-No Columns", checkQuery);
		it("[invalid/invalid-NoOptions.json] invalid-No Options", checkQuery);
		it("[invalid/invalid-NoWhere.json] invalid-No Where", checkQuery);
		it("[invalid/invalid-WhereIsEmptyTooBigData.json] invalid-Where Is Empty Too BigData", checkQuery);
		it("[invalid/invalid-ColumnEmptyArray.json] invalid-Column Empty Array", checkQuery);
		// it("[invalid/invalidQueryString.json] invalid query string", checkQuery);

		// comparator incorrect
		// a lot!!!
		// invalid a lotttt
		// we need to make more valid and invalid

		// for EBNF Logic, make sure filter works
		it("[valid/eBNF-Using1AndAnd1Not.json] And and Not", checkQuery);
		it("[valid/eBNF-Using1AndAnd2Not.json] And and 2 Not", checkQuery);
		it("[valid/eBNF-Using1OrAnd1Not.json] Or and Not", checkQuery);
		it("[valid/eBNF-Using1OrAnd2Not.json] Or and 2 Not", checkQuery);
		it("[valid/eBNF-Using2AndAnd2Not.json] 2 And and 2 Not", checkQuery);
		it("[valid/eBNF-Using2OrAnd2Not.json] 2 Or and 2 Not", checkQuery);
		it("[valid/eBNF-UsingAndAndOrAnd2Not.json] And and Or and 2 Not", checkQuery);
		it("[valid/eBNF-UsingOrAndAndAnd2Not.json] Or and And and 2 Not", checkQuery);
		// and and or invalid, n ested stuff?, columns names valid or not, datasets name, wildcards, syntax error,
	});
});

import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import JSZip from "jszip";
import fs from "fs-extra";
import { QueryEngine } from "./QueryEngine";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 */

const jsonConst = 2;
export class Section {
	public Title: string;
	public id: string;
	public Professor: string;
	public Audit: number;
	public Year: number;
	public Course: string;
	public Pass: number;
	public Fail: number;
	public Avg: number;
	public Subject: string;

	constructor(
		Title: string,
		id: string,
		Professor: string,
		Audit: number,
		Year: number,
		Course: string,
		Pass: number,
		Fail: number,
		Avg: number,
		Subject: string
	) {
		this.Title = Title;
		this.id = id;
		this.Professor = Professor;
		this.Audit = Audit;
		this.Year = Year;
		this.Course = Course;
		this.Pass = Pass;
		this.Fail = Fail;
		this.Avg = Avg;
		this.Subject = Subject;
	}

	// i didnt want to do this but since setup not as a object

	public getField(field: string): any {
		switch (field) {
			case "avg":
				return this.Avg;
			case "pass":
				return this.Pass;
			case "fail":
				return this.Fail;
			case "audit":
				return this.Audit;
			case "year":
				return this.Year;
			case "dept":
				return this.Subject;
			case "id":
				return this.Course;
			case "instructor":
				return this.Professor;
			case "title":
				return this.Title;
			case "uuid":
				return this.id;
			default:
				throw new InsightError(`Invalid field "${field}".`);
		}
	}
}
export class DataSets implements InsightDataset {
	public readonly id: string;
	public readonly kind: InsightDatasetKind;
	public readonly numRows: number;
	public readonly sections: Section[];

	constructor(id: string, kind: InsightDatasetKind, sections: Section[], numRows: number) {
		this.id = id;
		this.kind = kind;
		this.numRows = numRows;
		this.sections = sections;
	}

	public getNumRows(): number {
		return this.numRows;
	}
	public getKind(): InsightDatasetKind {
		return this.kind;
	}
	public getSections(): Section[] {
		return this.sections;
	}
	// maybe getter
}

class InsightDatasetLite implements InsightDataset {
	public readonly id: string;
	public readonly kind: InsightDatasetKind;
	public readonly numRows: number;

	constructor(id: string, kind: InsightDatasetKind, numRows: number) {
		this.id = id;
		this.kind = kind;
		this.numRows = numRows;
	}
}

export default class InsightFacade implements IInsightFacade {
	private dataSets: Map<string, DataSets> = new Map<string, DataSets>();
	private path = "data";
	private hasRetrieved = false;

	// before each operations (add, remove, list, query), I want to make sure that datasets from previous insight
	// has been retrieved

	private async isRetrieved(): Promise<void> {
		if (!this.hasRetrieved) {
			await this.retrieveDataset();
			this.hasRetrieved = true;
		}
	}
	private async retrieveDataset(): Promise<void> {
		await fs.ensureDir(this.path);
		const allPromise: Promise<string>[] = [];
		const persistData = await fs.readdir(this.path);
		for (const fileName of persistData) {
			allPromise.push(fs.readJSON(this.path + "/" + fileName));
		}
		await Promise.all(allPromise).then((retrievedDatasets: string[]) => {
			for (const dataset of retrievedDatasets) {
				const datasetJSON = JSON.parse(dataset);
				this.createDataset(datasetJSON);
			}
		});
	}

	private createDataset(JsonObject: any): void {
		const id = JsonObject.id;
		const kind = JsonObject.kind;
		const numRows = JsonObject.numRows;
		const sections: Section[] = [];
		for (const eachSection of JsonObject.sections) {
			this.pushSection(sections, eachSection);
		}
		this.dataSets.set(id, new DataSets(id, kind, sections, numRows));
	}

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		// let's make sure dataset from previous isnightfacade has been retrieved;
		await this.isRetrieved();
		// until C1, kind cannot be room, so I will make some safety net (inspired by Maurius test should reject adding rooms)
		if (kind === InsightDatasetKind.Rooms) {
			throw new InsightError();
		}
		this.idVerification(id);
		// I will do the parsing here, as elint won't allow me to do it inside promise
		// parsing
		// Array section contains
		const arraySections = await this.makeJson(content);

		// convert base64 into json file
		// const buffer = new Buffer.from(content, 'base64');
		// ID CONTAINS NO _
		// ID NOT AN EMPTY string
		// ID NOT A SINGLE WHITESPACE
		// course -> sections ->
		// go through all the sections, each file parse it as JSON, a list.
		// have to implement the valid function for section string.
		// arraySections contains sections inside each courses
		// do for loop of each string, make sure it is valid, and if it is make new class
		// I want a function that can iterate each section and check if it is a valid section or no
		const result: Section[] = [];
		for (const eachCourse of arraySections) {
			// each eachCourse, contains list of sections, we iterate each sections, make sure it is valid, and make new Section
			const contentSections: Section[] = this.createSectionArray(eachCourse);
			// push all of valid sections into result
			for (const section of contentSections) {
				result.push(section);
			}
		}
		// if there is no section at all, we throw error
		if (result.length === 0) {
			throw new InsightError();
		}
		// I want to make a function to persist my array of section
		const toPush = new DataSets(id, kind, result, result.length);
		// I want to make a function to check if path folder already exist or no
		// I want to write the file using async of fs-extra
		this.dataSets.set(id, toPush);
		await this.makePersist(id, toPush);
		return Array.from(this.dataSets.keys());
	}
	private async makePersist(id: string, sections: DataSets): Promise<void> {
		// use promise
		await fs
			.ensureDir(this.path)
			.then(async () => {
				await fs.writeJson(this.path + "/" + id, JSON.stringify(sections, null, jsonConst));
			})
			.catch((err) => {
				throw new InsightError(err);
			});
	}

	private idVerification(id: string): void {
		this.namingVerification(id);
		const arrayofId: string[] = Array.from(this.dataSets.keys());
		if (arrayofId.includes(id)) {
			throw new InsightError();
		}
	}

	private namingVerification(id: string): any {
		const regex = /^\s+$/; // this is regex for only space ( ) character, can be more than 1
		if (id === "" || regex.test(id) || id.includes("_")) {
			throw new InsightError();
		}
	}

	private async makeJson(content: string): Promise<string[]> {
		// we can only use JSZip
		const theJszip = new JSZip();
		// put the content inside buffer, it is not base64 anymore
		const data = Buffer.from(content, "base64");
		// fromJSZip would contain the content data
		const fromJSZip: JSZip = await theJszip.loadAsync(data);
		const result: string[] = [];
		// I will also verify if each of courses is inside courses folder in this function
		// object.keys to make it iterable
		const arrayPromise: Promise<string>[] = [];
		for (const courses of Object.keys(fromJSZip.files)) {
			if (!courses.startsWith("courses/")) {
				continue;
			}
			const regex = /^[^/]*\/[^/]*$/ // regex for only one /, which means the file only inside 1 folder (courses)
			if (!regex.test(courses)) {
				continue;
			}
			arrayPromise.push(fromJSZip.files[courses].async("string")); // from JSZip documentation
			// maybe I need to add one more test where there are 2 folder(courses, and something else), valid sections, it should be accepted
		}
		await Promise.all(arrayPromise).then((allSections: string[]) => {
			for (const value of allSections) {
				result.push(value);
			}
		});
		return result;
	}

	private createSectionArray(sections: string): Section[] {
		try {
			const parsedData: any = JSON.parse(sections);
			const result: Section[] = [];
			for (const toInput of parsedData.result) {
				if (this.isInvalidSection(toInput)) {
					continue;
				}
				this.pushSection(result, toInput);
			}
			return result;
		} catch {
			// it means the given string is not valid, let's keep going
			const errorArray: Section[] = [];
			return errorArray;
		}
	}

	private isInvalidSection(section: any): boolean {
		return (
			!("Title" in section) ||
			!("id" in section) ||
			!("Professor" in section) ||
			!("Audit" in section) ||
			!("Year" in section) ||
			!("Course" in section) ||
			!("Pass" in section) ||
			!("Fail" in section) ||
			!("Avg" in section) ||
			!("Subject" in section)
		);
	}

	private pushSection(result: Section[], toInput: any): void {
		// if section : overall, year = 1900
		let year: number;
		const yearForOverall = 1900;
		if (toInput.Section === "overall") {
			year = yearForOverall;
		} else {
			year = toInput.Year;
		}

		result.push(
			new Section(
				toInput.Title,
				toInput.id,
				toInput.Professor,
				toInput.Audit,
				// special case
				year,
				toInput.Course,
				toInput.Pass,
				toInput.Fail,
				toInput.Avg,
				toInput.Subject
			)
		);
	}

	public async removeDataset(id: string): Promise<string> {
		// let's make sure dataset from previous isnightfacade has been retrieved;
		await this.isRetrieved();
		this.namingVerification(id);
		const arrayofId: string[] = Array.from(this.dataSets.keys());
		if (!arrayofId.includes(id)) {
			throw new NotFoundError("Id not found");
		}
		this.dataSets.delete(id); // this was done by lint fix
		await this.deletePersist(id);
		return id;
	}

	private async deletePersist(id: string): Promise<void> {
		// With Promises:
		await fs
			.ensureDir(this.path)
			.then(async () => {
				await fs.remove(this.path + "/" + id);
			})
			.catch((err) => {
				throw new InsightError(err);
			});
	}

	public async performQuery(query: any): Promise<InsightResult[]> {
		// let's make sure dataset from previous isnightfacade has been retrieved;
		await this.isRetrieved();
		const engine = new QueryEngine(query, this.dataSets);
		const result = await engine.completeQuery(query);
		return new Promise((resolve, reject) => {
			try {
				resolve(result);
			} catch (err) {
				reject(err);
			}
		}); // should i await here?  needed by lint
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// let's make sure dataset from previous isnightfacade has been retrieved;
		await this.isRetrieved();
		const toReturn: InsightDataset[] = [];
		for (const [key, value] of this.dataSets) {
			const toPush = new InsightDatasetLite(key, value.getKind(), value.getNumRows());
			toReturn.push(toPush);
		}
		await Promise.resolve(); // shut up lint
		return toReturn;
	}
}

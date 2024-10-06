import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import JSZip from "jszip";
import fs from "fs";
import { QueryEngine } from "./QueryEngine";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 */

const jsonConst = 2;
export class Section {
	public readonly Title: String;
	public readonly id: String;
	public readonly Professor: String;
	public readonly Audit: Number;
	public readonly Year: Number;
	public readonly Course: String;
	public readonly Pass: Number;
	public readonly Fail: Number;
	public readonly Avg: Number;
	public readonly Subject: String;

	constructor(
		Title: String,
		id: String,
		Professor: String,
		Audit: Number,
		Year: Number,
		Course: String,
		Pass: Number,
		Fail: Number,
		Avg: Number,
		Subject: String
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

	public getFieldNumber(field: string): Number {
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

			default:
				throw new InsightError(`Invalid field "${field}".`);
		}
	}

	public getFieldString(field: string): String {
		switch (field) {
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
class DataSets implements InsightDataset{
	public readonly id: string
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

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		// until C1, kind cannot be room, so I will make some safety net (inspired by Maurius test should reject adding rooms)
		if (kind === InsightDatasetKind.Rooms) {
			throw new InsightError();
		}
		this.idVerification(id);
		// I will do the parsing here, as elint won't allow me to do it inside promise
		// parsing
		// Array section contains
		const arraySections = await this.makeJson(content);
		return new Promise((resolve, reject) => {
			// return Promise.reject("Not implemented.");
			try {
				// convert base64 into json file
				// const buffer = new Buffer.from(content, 'base64');
				// ID CONTAINS NO _
				// ID NOT AN EMPTY STRING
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
					//console.log('reach here');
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
				this.dataSets.set(id, toPush);
				this.makePersist(id, result);
				resolve(Array.from(this.dataSets.keys()));
				//
			} catch (error) {
				reject(error);
				//
			}
		});
	}

	private makePersist(id: string, sections: Section[]): void {
		if (!fs.existsSync(this.path)) {
			fs.mkdirSync(this.path);
		}
		try {
			fs.writeFileSync(this.path + "/" + id, JSON.stringify(sections, null, jsonConst));
		} catch {
			throw new InsightError();
		}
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
		// console.log(data);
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
			arrayPromise.push(fromJSZip.files[courses].async("string")); // from JSZip documentation
			// maybe I need to add one more test where there are 2 folder(courses, and something else), valid sections, it should be accepted
		}
		await Promise.all(arrayPromise).then((allSections: string[]) => {
			for (const value of allSections) {
				if (value !== "") {
					result.push(value);
				}
			}
		});
		return result;
	}

	private createSectionArray(sections: string): Section[] {
		try {
			const parsedData: any = JSON.parse(sections);
			//console.log(parsedData);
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
		result.push(
			new Section(
				toInput.Title,
				toInput.id,
				toInput.Professor,
				toInput.Audit,
				toInput.Year,
				toInput.Course,
				toInput.Pass,
				toInput.Fail,
				toInput.Avg,
				toInput.Subject
			)
		);
	}

	public async removeDataset(id: string): Promise<string> {
		await this.namingVerification(id);
		const arrayofId: string[] = Array.from(this.dataSets.keys());
		if (!arrayofId.includes(id)) {
			throw new NotFoundError("Id not found");
		}
		this.dataSets.delete(id);
		this.deletePersist(id);
		return id;
	}

	private deletePersist(id: string): void {
		if (!fs.existsSync(this.path)) {
			fs.mkdirSync(this.path);
		}
		try {
			fs.unlinkSync(this.path + "/" + id);
		} catch {
			throw new InsightError();
		}
	}

	public async performQuery(query: any): Promise<InsightResult[]> {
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
		// TODO: Remove this once you implement the methods!
		const toReturn: InsightDataset[] = [];
		for (const [key, value] of this.dataSets) {
			const toPush = new InsightDatasetLite(key, value.getKind(), value.getNumRows());
			toReturn.push(toPush);
		}
		return toReturn;
	}
}

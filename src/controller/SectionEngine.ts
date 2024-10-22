import { Dataset, DatasetEngine } from "./DatasetEngine";

import { InsightError } from "./IInsightFacade";

export class Section implements Dataset {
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
export class SectionEngine extends DatasetEngine {
	protected isInvalidPath(courses: string): boolean {
		return !courses.startsWith("courses/");
	}

	protected createDatasetArray(eachFileInString: [string, string]): Dataset[] {
		try {
			const parsedData: any = JSON.parse(eachFileInString[1]);
			const result: Section[] = [];
			for (const toInput of parsedData.result) {
				if (this.isInvalidSection(toInput)) {
					continue;
				}
				this.pushDataset(result, toInput);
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

	public pushDataset(result: Section[], toInput: any): void {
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
}

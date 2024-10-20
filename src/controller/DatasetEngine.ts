import JSZip from "jszip";

export interface Dataset {
	// Dataset to find generalizer between section and room
}

export abstract class DatasetEngine {
	private SectionResult: Dataset[] = [];

	public getSectionresult(): Dataset[] {
		return this.SectionResult;
	}

	// no shared field between section and room
	private content: string;

	constructor(content: string) {
		this.content = content;
	}

	// Both section and room need to unzip
	private async UnzipContent(): Promise<JSZip> {
		// we can only use JSZip
		const theJszip = new JSZip();
		// put the content inside buffer, it is not base64 anymore
		const data = Buffer.from(this.content, "base64");
		// fromJSZip would contain the content data
		const fromJSZip: JSZip = await theJszip.loadAsync(data);

		return fromJSZip;
	}

	// both would have different valid path
	protected abstract isInvalidPath(courses: string): boolean;

	// transform JSZIp into strig[] return string[] of each file in string
	private async JSZipToStrings(): Promise<string[]> {
		// DatasetArrayNotParsed is an array of string where each element is string reps of each of the file in the folder zip
		const DatasetArrayNotParsed: string[] = [];
		// I will also verify if each of courses is inside courses folder in this function
		const arrayPromise: Promise<string>[] = [];
		const fromJSZip: JSZip = await this.UnzipContent();
		for (const courses of Object.keys(fromJSZip.files)) {
			if (this.isInvalidPath(courses)) {
				continue;
			}
			arrayPromise.push(fromJSZip.files[courses].async("string")); // from JSZip documentation
			// maybe I need to add one more test where there are 2 folder(courses, and something else), valid sections, it should be accepted
		}
		await Promise.all(arrayPromise).then((allSections: string[]) => {
			for (const value of allSections) {
				DatasetArrayNotParsed.push(value);
			}
		});
		return DatasetArrayNotParsed;
	}

	// parsing dataset (json or htm) return Dataset[] where each element
	// it takes each string reps of file (each file can have a lot of section or room)
	protected abstract createDatasetArray(eachFileInString: string): Dataset[];

	public async StartParseAndCreateDataset(): Promise<Dataset[]> {
		const DatasetArrayNotParsed: string[] = await this.JSZipToStrings();
		for (const eachCourse of DatasetArrayNotParsed) {
			const datasetArray: Dataset[] = this.createDatasetArray(eachCourse);
			for (const section of datasetArray) {
				this.SectionResult.push(section);
			}
		}
		return this.SectionResult;
	}

	// just pushDataset
	public abstract pushDataset(result: Dataset[], toInput: any): void;
}

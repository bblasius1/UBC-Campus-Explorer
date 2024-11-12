import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import fs from "fs-extra";
import { QueryEngine } from "./QueryEngine/QueryEngine";
import { Dataset, DatasetEngine } from "./DatasetEngine"; // will remove datasetEngine
import { SectionEngine } from "./SectionEngine";
import { RoomEngine } from "./RoomEngine";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 */

const jsonConst = 2;

export class DatasetValue implements InsightDataset {
	public readonly id: string;
	public readonly kind: InsightDatasetKind;
	public readonly numRows: number;
	public readonly dataset: Dataset[];

	constructor(id: string, kind: InsightDatasetKind, dataset: Dataset[], numRows: number) {
		this.id = id;
		this.kind = kind;
		this.numRows = numRows;
		this.dataset = dataset;
	}

	public getNumRows(): number {
		return this.numRows;
	}
	public getKind(): InsightDatasetKind {
		return this.kind;
	}
	public getDataset(): Dataset[] {
		return this.dataset;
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
	private dataSets: Map<string, DatasetValue> = new Map<string, DatasetValue>();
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
		const dataset: Dataset[] = [];
		let datasetEngine: DatasetEngine; // will remove datsetEngine!!!
		if (kind === InsightDatasetKind.Sections) {
			datasetEngine = new SectionEngine("");
		} else if (kind === InsightDatasetKind.Rooms) {
			datasetEngine = new RoomEngine("");
			// change it to RoomEngine when already implemented
		} else {
			// dataset kind is wrong
			return;
		}
		for (const eachSection of JsonObject.dataset) {
			datasetEngine.pushDataset(dataset, eachSection);
		}
		this.dataSets.set(id, new DatasetValue(id, kind, dataset, numRows));
	}

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		// let's make sure dataset from previous isnightfacade has been retrieved;
		await this.isRetrieved();

		this.idVerification(id);

		let result: Dataset[];
		if (kind === InsightDatasetKind.Sections) {
			const sectionEngine = new SectionEngine(content);
			result = await sectionEngine.StartParseAndCreateDataset();
		} else if (kind === InsightDatasetKind.Rooms) {
			const roomEngine = new RoomEngine(content);
			result = await roomEngine.StartParseAndCreateDataset();
		} else {
			throw new InsightError("Insight Data Kind Wrong");
		}

		if (result.length === 0) {
			throw new InsightError("Content is empty");
		}

		const toPush = new DatasetValue(id, kind, result, result.length);

		this.dataSets.set(id, toPush);
		await this.makePersist(id, toPush);
		return Array.from(this.dataSets.keys());
	}

	// persist should be in different class, maybe later
	private async makePersist(id: string, dataset: DatasetValue): Promise<void> {
		// use promise
		await fs
			.ensureDir(this.path)
			.then(async () => {
				await fs.writeJson(this.path + "/" + id, JSON.stringify(dataset, null, jsonConst));
			})
			.catch((err) => {
				throw new InsightError(err);
			});
	}

	private idVerification(id: string): void {
		this.namingVerification(id);
		const arrayofId: string[] = Array.from(this.dataSets.keys());
		if (arrayofId.includes(id)) {
			throw new InsightError("No duplicate ID allowed");
		}
	}

	private namingVerification(id: string): any {
		const regex = /^\s+$/; // this is regex for only space ( ) character, can be more than 1
		if (id === "" || regex.test(id) || id.includes("_")) {
			throw new InsightError("ID not valid");
		}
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
		return toReturn;
	}
}

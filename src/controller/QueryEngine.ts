import { InsightError, InsightResult, ResultTooLargeError } from "./IInsightFacade";
import { DatasetValue } from "./InsightFacade";
import { Applier } from "./Applier";
import { Section } from "./SectionEngine";

/**
 * Here is the plan:
 * first go to options, validate this and fetch the dataset used in columns. this must match the ones used in WHERE
 * fetch the relevant dataset
 * go through each section in the dataset and apply the query to it, and determine if it should be included in the final result
 * How to go through?
 * top level ->
 * go to the filter, if is a GT, LT, EQ, IS, apply and make the section associated to be true or false (return true or false)
 * if AND, OR, go through each entry in the list and apply again above, apply OR or AND to each result
 * go through this at the very end and add it if true
 */

const VALID_MFIELDS = ["avg", "pass", "fail", "audit", "year"];
const VALID_SFIELDS = ["dept", "id", "instructor", "title", "uuid"];
const MAX_RESULTS = 5000;
const SPLIT_LENGTH_KEY = 2;
export class QueryEngine {
	private dataset_id: string;
	public query: Record<string, any>;
	public valid_dataset_ids: string[];
	private columns: string[] = [];

	private order = "";

	// use persistent data instead? maybe yes
	private DatasetInsight: Map<string, DatasetValue>;

	constructor(query: Record<string, any>, DatasetInsight: Map<string, DatasetValue>) {
		this.query = query;
		this.dataset_id = ""; // This can be set by parsing the query's columns or other parts
		this.valid_dataset_ids = Array.from(DatasetInsight.keys()); // array of existing dataset ids
		// wtf you do Object.keys(map) -> this retunrs bs
		// DatasetInsight.keys() is correct. But for objects this wont work
		this.DatasetInsight = DatasetInsight;
	}

	private async validateQuery(query: any): Promise<Record<string, any>> {
		if (typeof query !== "object" || query === null) {
			throw new InsightError("Query must be a valid JSON object");
		}

		if (Array.isArray(query.WHERE)) {
			throw new InsightError("Query must be object");
		}

		const queryObj = query as Record<string, any>;

		if (!queryObj.OPTIONS) {
			throw new InsightError("missing OPTIONS");
		}

		await this.getDatasetIdValidateColumns(query.OPTIONS);

		if (!queryObj.WHERE) {
			throw new InsightError("missing WHERE");
		}

		let whereCount = 0;

		// Iterate over object keys and count occurrences of "WHERE"
		for (const key in queryObj) {
			if (key === "WHERE") {
				whereCount++;
			}
		}
		if (whereCount > 1) {
			throw new InsightError("Can only have one WHERE key");
		}
		if (Object.keys(queryObj.WHERE).length > 1) {
			throw new InsightError("WHERE can only have one filter");
		}

		// Return true if there is more than 1 "WHERE" key

		return queryObj;
	}

	private validateAndFetchDs(): Section[] {
		const dataset = this.DatasetInsight.get(this.dataset_id);
		const selectedDataset: Section[] = dataset?.getDataset() as Section[];
		return selectedDataset;
	}

	public async completeQuery(query: any): Promise<InsightResult[]> {
		// query has been validated for OPTIONS and WHERE
		const validQuery = await this.validateQuery(query);
		// this.dataset_id has been set to appropiate one
		// this.columns has been set
		// fetch the dataset we are concerned with, using the one specified in COLUMNS
		const ds: Section[] = this.validateAndFetchDs();
		const parsedQuery: Section[] = this.parseSections(ds);

		// can make all promises

		// loop through each section in the specified dataset. Create new Applier for each section
		// apply filter recursively

		// where is allowed to be empty, so inlcude everything

		let result = new Set<Section>();

		if (Object.keys(validQuery.WHERE).length === 0) {
			result = new Set(parsedQuery);
			if (result.size > MAX_RESULTS) {
				throw new ResultTooLargeError();
			}
		}

		// maybe make applier async + callback
		for (const sect of parsedQuery) {
			const perfomedQuery = new Applier(sect, this);
			// maybe return a callback when done to push to array instead
			const include = perfomedQuery.performQuery(validQuery); // await to shut up lint
			if (include) {
				result.add(sect);
				if (result.size > MAX_RESULTS) {
					throw new ResultTooLargeError();
				}
			}
		}
		const insightRes = this.applyOptionsOrder(Array.from(result));
		return Promise.resolve(insightRes);
	}

	// repretitive iteration through sections... change later
	private applyOptionsOrder(sections: Section[]): InsightResult[] {
		// InsightResult[] is an list with {skey : string} or {mkey : number}
		const temp: InsightResult[] = [];

		sections.forEach((section: Section) => {
			const record: Record<string, string | number> = {};
			for (const key of this.columns) {
				// difference betwen of vs in
				const stringKey: string = key.valueOf();
				const field = key.split("_")[1];
				record[stringKey] = section.getField(field);
			}
			temp.push(record);
		});

		if (this.order !== "") {
			temp.sort((sect1: InsightResult, sect2: InsightResult) => {
				const val1 = sect1[this.order];
				const val2 = sect2[this.order];
				if (typeof val1 === "number" && typeof val2 === "number") {
					return Number(val1) - Number(val2);
				}
				if (typeof val1 === "string" && typeof val2 === "string") {
					// const removeSpace1 = val1.replace(/ /g,'');
					// const removeSpace2 = val2.replace(/ /g,'');
					return val1.localeCompare(val2, undefined, { ignorePunctuation: true });
				}
				// no need to handle other case or throw error, because we have validated
				return 0;
			});
		}
		return temp;
	}

	private parseSections(sections: Section[]): Section[] {
		return sections.map((section: any) => {
			return new Section(
				section.Title,
				String(section.id),
				section.Professor,
				section.Audit,
				Number(section.Year),
				section.Course,
				section.Pass,
				section.Fail,
				section.Avg,
				section.Subject
			);
		});
	}
	// get the valid dataset id needed
	// sets the dataset id for this query
	private async getDatasetIdValidateColumns(options: any): Promise<void> {
		if (!options.COLUMNS) {
			throw new InsightError("no COLUMNS, is required");
		}

		const columns: string[] = options.COLUMNS;

		if (columns.length === 0) {
			throw new InsightError("need at least one column entry");
		}

		for (const column of columns) {
			if (typeof column !== "string") {
				throw new InsightError("invalid non string entry in COLUMNS");
			}
			this.validateKey(column, true, false);
			this.columns.push(column);
		}

		if (options.ORDER) {
			this.validateOrder(options.ORDER);
		}
		if (options.ORDER === "") {
			throw new InsightError("Order cannot be empty");
		}
		await Promise.resolve();
	}

	private validateOrder(order: string): void {
		if (!order) {
			throw new InsightError("ORDER canot be empty");
		}
		if (!this.columns.includes(order)) {
			throw new InsightError("ORDER must be in COLUMNS");
		}
		if (order === "") {
			throw new InsightError("ORDER canot be empty");
		}
		this.order = order;
		// no need to check if a valid key, since all columns will be valid keys. if not in it, its invalid
	}

	// requires mkey to be string
	// usage: general should be set as true to check if any valid key, if not set false and specify if mkey
	public validateKey(key: string, general: boolean, mkey: boolean): void {
		let validfields: string[] = [];
		if (general) {
			// general case when checking any key
			validfields = VALID_MFIELDS.concat(VALID_SFIELDS);
		} else {
			if (mkey) {
				validfields = VALID_MFIELDS;
			} else {
				validfields = VALID_SFIELDS;
			}
		}

		const split = key.split("_");

		if (split.length !== SPLIT_LENGTH_KEY) {
			// must be length 2
			throw new InsightError("invalid key, more than one underscore: " + key);
		}

		// validate found idstring
		const idstring: string = split[0];

		if (!this.valid_dataset_ids.includes(idstring)) {
			throw new InsightError("dataset does not exist " + idstring);
		}

		// if this.dataset_id !== undefined, means dataset has  been set
		if (this.dataset_id !== "" && this.dataset_id !== idstring) {
			throw new InsightError("Referencing multiple DatasetInsight in a query" + this.dataset_id + "  " + idstring);
		}

		// other cases? when dataset id is empty>

		// first time, set the dataset id
		// sets the dataset for this specific query search
		if (this.dataset_id === "") {
			// if not needed here
			this.dataset_id = idstring;
		}
		const field: string = split[1];
		// hopefully case sensitive, typescript be weird
		if (!validfields.includes(field)) {
			throw new InsightError("invalid field");
		}

		// good key, continue
	}
}

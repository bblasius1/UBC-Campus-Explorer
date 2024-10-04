import { InsightError, InsightResult, ResultTooLargeError } from "./IInsightFacade";
import { Section } from "./InsightFacade";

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

const valid_mfields = ["avg", "pass", "fail", "audit", "year"];
const valid_sfields = ["dept", "id", "instructor", "title", "uuid"];

class Applier {
	public section: Section;
	public include: boolean = false;

	private engine: QueryEngine;
	constructor(section: Section, engine: QueryEngine) {
		this.section = section;
		this.engine = engine;
	}

	public performQuery(query: any) {
		let result: boolean = this.applyFilter(query.WHERE);

		// final result of query to whether include this seciton or not
		this.include = result;
	}
	// a where
	public applyFilter(query: any): boolean {
		const queryObj = query as Record<string, any>;

		let result = true;

		for (let filter of Object.keys(queryObj)) {
			// shoud be just one
			switch (filter) {
				case "AND":
					result = this.applyAnd(queryObj.AND);
					break;
				case "OR":
					result = this.applyOr(queryObj.OR);
					break;
				case "NOT":
					result = this.applyNot(queryObj.NOT); // switch the current state
					break;
				case "GT":
					result = this.applyGt(queryObj.GT);
					break;
				case "LT":
					result = this.applyLt(queryObj.GT);
					break;
				case "EQ":
					result = this.applyEq(queryObj.EQ);
					break;
				case "IS":
					result = this.applyIs(queryObj.IS);
					break;
				default:
					throw new InsightError("invalid filter key");
			}
		}
		return result;
	}

	// a list of objects (filters)
	private applyAnd(filterlist: any[]): boolean {
		if (typeof filterlist !== "object" || filterlist === null) {
			throw new InsightError("AND must have entries");
		}

		let result = true;
		for (let filter of filterlist) {
			result = this.applyFilter(filter) && result;
		}
		return result;
	}

	private applyNot(notquery: any): boolean {
		if (typeof notquery !== "object" || notquery === null) {
			throw new InsightError("OR must have entries");
		}

		if (typeof notquery !== "object" || notquery === null) {
			throw new InsightError("IS must have object entry: " + notquery);
		}

		const keys = Object.keys(notquery);

		if (keys.length != 1) {
			throw new InsightError("IS must only have one key");
		}

		let result = true;
		for (let key of keys) {
			// is length one
			result = this.applyFilter(notquery.key);
		}

		// apply NOT
		return !result;
	}

	private applyOr(filterlist: any[]): boolean {
		if (typeof filterlist !== "object" || filterlist === null) {
			throw new InsightError("OR must have entries");
		}

		// true by default??
		let result = true;
		for (let filter of filterlist) {
			result = this.applyFilter(filter) || result;
		}
		return result;
	}

	private applyGt(gtquery: any): boolean {
		// repeated code from IS
		let result: (string | number)[] = this.validateMCompatator(gtquery);

		// sussy

		let mkey: string = result[0] as string;
		let inputnumber: number = result[1] as number;

		// less than only
		return (this.section.getFieldNumber(mkey) as number) > inputnumber;
	}
	private applyLt(ltquery: any): boolean {
		// repeated code from IS
		let result: (string | number)[] = this.validateMCompatator(ltquery);

		// sussy
		let mkey: string = result[0] as string;
		let inputnumber: number = result[1] as number;

		// less than only
		return (this.section.getFieldNumber(mkey) as number) < inputnumber;
	}

	private applyEq(eqquery: any): boolean {
		// repeated code from IS
		let result: (string | number)[] = this.validateMCompatator(eqquery);

		// sussy
		let mkey: string = result[0] as string;
		let inputnumber: number = result[1] as number;

		// not triple eq?
		return (this.section.getFieldNumber(mkey) as number) == inputnumber;
	}

	private applyIs(isquery: any): boolean {
		if (typeof isquery !== "object" || isquery === null) {
			throw new InsightError("IS must have object entry: " + isquery);
		}

		const keys = Object.keys(isquery);
		if (keys.length != 1) {
			throw new InsightError("IS must only have one key");
		}

		let inputstring = "";
		let skey = "";
		for (let key of keys) {
			// is length one
			if (typeof key !== "string") {
				throw new InsightError("invalid non string key for IS");
			}
			if (typeof isquery[key] !== "string") {
				throw new InsightError("invalid non string field for IS");
			}
			skey = key;
			inputstring = isquery[key];
		}

		// validate an skey and check if referncing correct dataset
		this.engine.validateKey(skey, false, false);

		// should work wildcard regex
		const regex = new RegExp(`^${inputstring.replace(/\*/g, ".*")}$`);
		const fieldValue = this.section.getFieldString(inputstring);
		return regex.test(String(fieldValue)); // return true if regex applied, false if not
	}

	// query must be an mcomparator query
	private validateMCompatator(query: any) {
		if (typeof query !== "object" || query === null) {
			throw new InsightError("EQ must have object entry");
		}
		let keys = Object.keys(query);

		if (keys.length != 1) {
			throw new InsightError("EQ must only have one key");
		}

		let inputnumber = 0;
		let mkey = "";
		for (let key of keys) {
			// is length one
			if (typeof key !== "string") {
				throw new InsightError("invalid non string key for EQ: " + key);
			}
			// has an mfield
			if (typeof query[key] !== "number") {
				throw new InsightError("invalid non number field for EQ " + query.key);
			}
			mkey = key;
			inputnumber = query[key];
		}

		// validate an skey and check if referncing correct dataset
		this.engine.validateKey(mkey, false, true);
		// list since we dont know mkey
		let key = mkey.split("_")[1];
		return [key, inputnumber];
	}
}
export class QueryEngine {
	private dataset_id: string | undefined;
	public query: Record<string, any>;
	public valid_dataset_ids: string[];
	private columns: string[] = [];

	private order: string = "";

	// use persistent data instead?
	private datasets: Map<string, Section[]>;

	constructor(query: Record<string, any>, datasets: Map<string, Section[]>) {
		this.query = query;
		this.dataset_id = undefined; // This can be set by parsing the query's columns or other parts
		this.valid_dataset_ids = Object.keys(datasets); // array of existing dataset ids
		this.datasets = datasets;
	}

	private validateQuery(query: any): Record<string, any> {
		if (typeof query !== "object" || query === null) {
			throw new InsightError("Query must be a valid JSON object");
		}

		const queryObj = query as Record<string, any>;
		if (!queryObj.OPTIONS) {
			throw new InsightError("missing OPTIONS");
		}

		this.getDatasetIdValidateColumns(query.OPTIONS);

		if (!queryObj.WHERE) {
			throw new InsightError("missing WHERE");
		}
		return queryObj;
	}
	private validateAndFetchDs(): Section[] {
		if (this.dataset_id === undefined)
			throw new InsightError(
				"This is a bad error, datset id should have been set ingetDataSetID, or throw an insght error"
			);

		const selectedDataset: Section[] | undefined = this.datasets.get(this.dataset_id);
		if (selectedDataset === undefined) {
			throw new InsightError(
				"There shouldnt be an error (an unintended) here, since dataset_Id must be a valid dataset id"
			);
		}
		return selectedDataset;
	}
	public async performQuery(query: any): Promise<InsightResult[]> {
		return new Promise((resolve, reject) => {
			try {
				// query has been validated for OPTIONS and WHERE
				let validQuery = this.validateQuery(query);
				// this.dataset_id has been set to appropiate one
				// this.columns has been set

				// fetch the dataset we are concerned with, using the one specified in COLUMNS
				let ds: Section[] = this.validateAndFetchDs();

				// can make all promises
				let finishedQueries: Applier[] = [];

				// loop through each section in the specified dataset. Create new Applier for each section
				// apply filter recursively
				ds.forEach((sect: Section) => {
					let perfomedQuery = new Applier(sect, this);
					// maybe return a callback when done to push to array instead
					perfomedQuery.performQuery(validQuery);
					finishedQueries.push(perfomedQuery);
				});

				let result: Section[] = [];
				// maybe make an applier return a promise or make async for performance
				finishedQueries.forEach((fin: Applier) => {
					if (fin.include) {
						result.push(fin.section);
					}
					// max is 5000
					if (result.length > 5000) {
						throw new ResultTooLargeError();
					}
				});

				// apply the options now, return it
				let insightRes = this.applyOptionsOrder(result);
				resolve(insightRes);
			} catch (err) {
				reject(err);
			}
		});
	}

	// repretitive iteration through sections... change later
	private applyOptionsOrder(sections: Section[]): InsightResult[] {
		// InsightResult[] is an list with {skey : string} or {mkey : number}
		let temp: InsightResult[] = [];
		sections.forEach((section: Section) => {
			let record: Record<string, string | number> = {};
			for (let key of this.columns) {
				// difference betwen of vs in
				let stringKey: string = key.valueOf();
				let field = key.split("_")[1];
				if (QueryEngine.isMkey(key)) {
					// is there a point to be static
					// mkey is number
					record[stringKey] = section.getFieldNumber(field).valueOf() as number;
					temp.push(record);
				} else {
					// its an skey instead
					record[stringKey] = section.getFieldString(field).valueOf() as string;
					temp.push(record);
				}
			}
		});

		if (this.order !== "") {
			// this is ass bruh, maybe make treemap

			// sort in reverse
			temp.sort((sect1, sect2) => {
				return (sect1[this.order] as number) - (sect2[this.order] as number);
			});
		}
		return temp;
	}

	private static isMkey(key: string): boolean {
		let field = key.split("_")[1];
		return valid_mfields.includes(field);
	}

	// get the valid dataset id needed
	// sets the dataset id for this query
	private getDatasetIdValidateColumns(options: any) {
		if (!options.COLUMNS) {
			throw new InsightError("no COLUMNS, is required");
		}

		let columns: string[] = options.COLUMNS;

		if (columns.length == 0) {
			throw new InsightError("need at least one column entry");
		}

		for (let column of columns) {
			if (typeof column !== "string") {
				throw new InsightError("invalid non string entry in COLUMNS");
			}
			this.validateKey(column, true, false);
			this.columns.push(column);
		}

		if (options.ORDER) {
			this.validateOrder(options.ORDER);
		}
	}

	private validateOrder(order: string) {
		if (!this.columns.includes(order)) {
			throw new InsightError("ORDER must be in COLUMNS");
		}
		this.order = order;
		// no need to check if a valid key, since all columns will be valid keys. if not in it, its invalid
	}

	// requires mkey to be string
	// usage: general should be set as true to check if any valid key, if not set false and specify if mkey
	public validateKey(key: string, general: boolean, mkey: boolean) {
		let validfields: string[] = [];

		if (general) {
			// general case when checking any key
			validfields = valid_mfields.concat(valid_sfields);
		} else {
			if (mkey) {
				validfields = valid_mfields;
			} else {
				validfields = valid_sfields;
			}
		}

		let split = key.split("_");

		if (split.length != 2) {
			// must be length 2
			throw new InsightError("invalid key, more than one underscore: " + key);
		}

		// validate found idstring
		let idstring: string = split[0];

		if (!this.valid_dataset_ids.includes(idstring)) throw new InsightError("dataset does not exist " + idstring);

		// if this.dataset_id !== undefined, means dataset has  been set
		if (this.dataset_id !== undefined && this.dataset_id !== idstring) {
			throw new InsightError("Referencing multiple datasets in a query" + this.dataset_id + "  " + idstring);
		}

		// other cases? when dataset id is empty>

		// first time, set the dataset id
		// sets the dataset for this specific query search
		if (this.dataset_id === undefined) {
			// if not needed here
			this.dataset_id = idstring;
		}
		let field: string = split[1];
		// hopefully case sensitive, typescript be weird

		if (!validfields.includes(field)) throw new InsightError("invalid field");

		// good key, continue
	}
}

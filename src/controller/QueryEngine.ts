import { InsightError, InsightResult, ResultTooLargeError } from "./IInsightFacade";
import { DatasetValue } from "./InsightFacade";
import { Applier } from "./Applier";
import { Section } from "./SectionEngine";
import { Dataset } from "./DatasetEngine";
import { Room } from "./RoomUtils";
import {  multiGroupBy, GroupByResult} from "./Transformer";

/**
 * for transformations:
 * 	go to transformations first if it exists
 * group and apply must exist within this
 * check group first, it must:
 * 			be valid KEY, (we can use current implementation fine)
 * save these somewhere prob
 * check APPLY:
 * 		each object wthin list of apply ruels
 * 		unique key (save these, )
 * 		each rule should apply one of VALID_APPLY
 * check ORDER:
 * 		can simply be a key
 * 		dir must be up or down, and keys must be non empty and all ORDER keys should be in columns
  * check COLUMNS:
 * 		columns must have all of ORDER
 * 		if transofrmations is present, it can only include ones mentioned in group or apply (but need not all)
 * we should:
 * run performquery first
 * we should groupby on result
 * apply to each group found
 */

const VALID_MFIELDS = ["avg", "pass", "fail", "audit", "year", "lat", "lon", "seats"];
const VALID_SFIELDS = ["dept", "id", "instructor", "title", "uuid", "fullname", "shortname", 
	"number", "name",  "address",  "type",  "furniture", "href"];
const VALID_APPLY = ["MAX", "MIN", "AVG", "SUM", "COUNT"];
const VALID_SORT = ["DOWN", "UP"];
const MAX_RESULTS = 5000;
const SPLIT_LENGTH_KEY = 2;


export class QueryEngine {
	private dataset_id: string;
	public query: Record<string, any>;
	public valid_dataset_ids: string[];
	private columns: string[] = [];


	private groupIsPresent : boolean = false;
	private validColumns : string[] = []; // 
	private order = "";

	private dir = "";
	private orderKeys = [];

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

		
		if (queryObj.TRANSFORMATIONS) {
			this.validateTransformations(queryObj.TRANSFORMATIONS);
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

	
	// validate the TRANdformations query
	// needs GROUP and APPLY
	// save the APPLY keys into columns, the COLUMNS can only contain these (but doesnt have to)
	// cannot be empty string
	// refernece UI fails on key with _, but dont see hwo this cant be allowed
	// 
	private validateTransformations(query : any) {
		if (!query.GROUP) {
			throw new InsightError("Transformations missing GROUP");
		}
		if (!query.APPLY) {
			throw new InsightError("Transformations missing APPLY");
		}
		this.validateAndfetchApplyKeys(query.APPLY);
		this.validateGroup(query.GROUP);
	}

	// groups should have valid keys, if rooms: the rooms related, sections the others
	// can be multiple
	private validateGroup(query : any) {
		if (!Array.isArray(query)) {
			throw new InsightError("GROUP must be array")
		}
		if (query.length === 0) {
			throw new InsightError("GROUP must be non emtpty array");
		}

		this.groupIsPresent = true;
		for (let key of query) {
			this.validateKey(key, true, false);
			this.validColumns.push(key);
		}

	}
	// set this.columns to be the keys found in APPLY list, must not contain duplicates
	private validateAndfetchApplyKeys(query : any) {
		if (!Array.isArray(query)) {
			throw new InsightError("APPLY must be array")
		}

		if (query.length === 0) return;
		for (let applyrule of query) {
			// object is the applyrule, must not have underscore
			this.validateApplyRule(applyrule);
		}
	}

	private validateApplyRule(applyRule : any) {
		if (typeof applyRule !== "object" || applyRule === null) {
			throw new InsightError("applyRule must be a valid  object");
		}
		let applykeys = Object.keys(applyRule);

		if (applykeys.length === 0 || applykeys.length > 1) {
			throw new InsightError("applyRule must have one key");
		}

		let applykey = applykeys[0]; // is length one

		if (applykey === "") {
			throw new InsightError("applyRule must not be empty string");
		}
		if (applykey.includes('_')) {
			throw new InsightError("applyRule must not contain underscore");
		}

		let applyBody = applyRule[applykey]; // the body, MAX : rooms_seats etc..
		let applyBodyKeys = Object.keys(applyBody); // MAX
		let applyBodyKey = applyBodyKeys[0]; // is length one
		if (applyBodyKeys.length !== 1) {
			throw new InsightError("apply body must havethan one key")
		}

		if (!(VALID_APPLY.includes(applyBodyKey))) {
			throw new InsightError("apply body key is not one of MAX, MIN etc")
		}

		this.validColumns.push(applykey);
	}

	private validateAndFetchDs(): Dataset[] {
		const dataset : DatasetValue | undefined = this.DatasetInsight.get(this.dataset_id);
		const selectedDataset: Dataset[] = dataset?.getDataset() as Dataset[];
		if (selectedDataset instanceof Section) {
			this.parseSections(selectedDataset)
		} else{
			this.parseRooms(selectedDataset)
		}
		return selectedDataset;
	}

	private parseRooms(rooms: Dataset[]): Dataset[] {
		return rooms.map((room: any) => {
			return new Room(
				room.fullname, 
				room.shortname,
				room.number,
				room.name,
				room.address,
				room.lat,
				room.lon,
				room.seats,
				room.type,
				room.furniture,
				room.href
			);
		});
	}
	private parseSections(sections: Dataset[]): Dataset[] {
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

	public async completeQuery(query: any): Promise<InsightResult[]> {
		// query has been validated for OPTIONS and WHERE
		const validQuery = await this.validateQuery(query);
		// this.dataset_id has been set to appropiate one
		// this.columns has been set
		// fetch the dataset we are concerned with, using the one specified in COLUMNS
		const parsedQuery: Dataset[] = this.validateAndFetchDs();
		// can make all promises

		// loop through each section in the specified dataset. Create new Applier for each section
		// apply filter recursively

		// where is allowed to be empty, so inlcude everything

		let result = new Set<Dataset>();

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
		if (this.groupIsPresent) {
			// this.applyGroupby(validQuery.TRANSFORMATION, result); // group by specification, and apply
		}

		const insightRes = this.applyOptionsOrder(Array.from(result));

		return Promise.resolve(insightRes);
	}

	// private applyGroupby(query : any, result : Set<Dataset>) : GroupByResult {
	// 	// let groups = [];
	// 	// for (let group of query.GROUP) {
	// 	// 	groups.push(group)
	// 	// }
	// 	// // Aggregator function for calculating average of `sections_avg`
	// 	// const avgAggregator = (values: Section[]) => {
	// 	// 	const sum = values.reduce((acc, item) => acc + item.sections_avg, 0);
	// 	// 	return sum / values.length;
	// 	// };
		
	// 	// const groupedAverages = multiGroupBy(result as unknown[], query.GROUP, avgAggregator);
	// 	// return groupedAverages;
	// }
		// repretitive iteration through sections... change later
	private applyOptionsOrder(sections: Dataset[]): InsightResult[] {
		// InsightResult[] is an list with {skey : string} or {mkey : number}
		const temp: InsightResult[] = [];

		sections.forEach((section: Dataset) => {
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


	// get the valid dataset id needed
	// sets the dataset id for this query

	// COLUMNS must have ORDER key. if transformations present, cannot have normal room parameters
	// applykey ::= [^_]+ // One or more of any character, except underscore.
	// if we have TRANSFORMATIONS, we cant have empty strings, and underscores
	private async getDatasetIdValidateColumns(options: any): Promise<void> {
		if (!options.COLUMNS) {
			throw new InsightError("no COLUMNS, is required");
		}

		const columns: string[] = options.COLUMNS;

		if (columns.length === 0) {
			throw new InsightError("need at least one column entry");
		}

		if (options.ORDER) {
			this.validateOrder(options.ORDER);
			if (this.dir !== "") {
				for (const key of this.orderKeys) {
					if (!(key in columns)) {
						throw new InsightError("COLUMNS must include all keys of ORDER")
					}
				}
			} 
		}
		
		for (const column of columns) {
			if (typeof column !== "string") {
				throw new InsightError("invalid non string entry in COLUMNS");
			}
			if (this.groupIsPresent){
				if (column in this.validColumns){
					this.columns.push(column);
				} else {
					throw new InsightError("COLUMNS must include GROUP or applyKeys")
				}
			} else {
				this.validateKey(column, true, false);
				this.columns.push(column);
			}
		}
		if (this.order !== "") {
			if (!this.columns.includes(this.order)) {
				throw new InsightError("ORDER must be in COLUMNS");
			}
		}
		await Promise.resolve();
	}

	private validateOrder(order: any): void {
		if (!order) {
			throw new InsightError("ORDER canot be empty");
		}
		if (typeof order !== "object") {
			if (typeof order !== "string") {
				throw new InsightError("ORDER must be singular string");
			}
			if (order === "") {
				throw new InsightError("ORDER canot be empty");
			}
			this.order = order;
		} else {
			if (!(order.dir)) {
				throw new InsightError("DIR missing in ORDER");
			}
			if (!(order.keys)) {
				throw new InsightError("KEYS missing in ORDER");
			}
			if (Array.isArray(order.keys) || order.keys.length === 0) {
				throw new InsightError("KEYS should be non empty array");
			}
			for(let key of order.keys) {
				if (typeof key !== "string") {
					throw new InsightError("ORDER keys must be string")
				}
				if (this.groupIsPresent) {
					if (!(key in this.validColumns)) {
						throw new InsightError("if TRANSFORMATIONS present, all COLUMN keys must be from GROUP or APPLY, hence ORDER may not contain: " + key)
					}
				}
			}
			if (!(order.dir in VALID_SORT)) {
				throw new InsightError("dir must be down or up")
			}
			this.orderKeys = order.keys;
			this.dir = order.dir
		}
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

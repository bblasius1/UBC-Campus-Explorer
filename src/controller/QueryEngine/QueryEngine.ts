import { InsightError, InsightResult, ResultTooLargeError } from "../IInsightFacade";
import { DatasetValue } from "../InsightFacade";
import { Applier } from "./Applier";
import { Dataset } from "../DatasetEngine";
import { groupByApply } from "./Transformer";
import { applySort, applySortDirectional, extractColumns } from "./ValidateUtils";
import { parseRooms, parseSections, parseToInsightRes } from "./ValidateUtils";
import { VALID_APPLY, MAX_RESULTS, VALID_SORT } from "./Constants";
import { VALID_MFIELDS, VALID_SFIELDS, SPLIT_LENGTH_KEY, MAX_KEYS } from "./Constants";
// just refacor little bit to reduce number of lines
export class QueryEngine {
	private dataset_id: string;
	public query: Record<string, any>;
	public valid_dataset_ids: string[];
	private columns: string[] = [];

	private groupIsPresent = false;
	private validColumns: string[] = []; //
	private order = "";

	private dir = "";
	private orderKeys: string[] = [];

	private applyrules: [string, string, string][] = [];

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
		if (typeof query !== "object" || query === null || Array.isArray(query.WHERE)) {
			throw new InsightError("Query must be a valid JSON object");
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
	private validateTransformations(query: any): void {
		if (!query.GROUP || !query.APPLY) {
			throw new InsightError("Transformations missing GROUP or APPLY");
		}
		if (Object.keys(query).length > MAX_KEYS) {
			throw new InsightError("Transformations has extra keys");
		}

		this.validateAndfetchApplyKeys(query.APPLY);
		this.validateGroup(query.GROUP);
	}

	// groups should have valid keys, if rooms: the rooms related, sections the others
	// can be multiple
	private validateGroup(query: any): void {
		if (!Array.isArray(query)) {
			throw new InsightError("GROUP must be array");
		}
		if (query.length === 0) {
			throw new InsightError("GROUP must be non emtpty array");
		}

		this.groupIsPresent = true;
		for (const key of query) {
			this.validateKey(key, true, false);
			this.validColumns.push(key);
		}
	}
	// set this.columns to be the keys found in APPLY list, must not contain duplicates
	private validateAndfetchApplyKeys(query: any): void {
		if (!Array.isArray(query)) {
			throw new InsightError("APPLY must be array");
		}
		if (query.length === 0) {
			return;
		}

		for (const applyrule of query) {
			// object is the applyrule, must not have underscore
			this.validateApplyRule(applyrule);
		}
	}

	private validateApplyRule(applyRule: any): void {
		if (typeof applyRule !== "object" || applyRule === null) {
			throw new InsightError("applyRule must be a valid  object");
		}
		const applykeys = Object.keys(applyRule);

		if (applykeys.length === 0 || applykeys.length > 1) {
			throw new InsightError("applyRule must have one key");
		}

		const applykey = applykeys[0]; // is length one

		if (applykey === "" || applykey.includes("_")) {
			throw new InsightError("applyRule must not be empty string or contain udnerscore");
		}

		const applyBody = applyRule[applykey]; // the body, MAX : rooms_seats etc..
		const applyBodyKeys = Object.keys(applyBody); // MAX
		const applyBodyKey = applyBodyKeys[0]; // is length one
		if (applyBodyKeys.length !== 1 || !VALID_APPLY.includes(applyBodyKey)) {
			throw new InsightError("apply body must havethan one key and one of MAX, MIN etc");
		}

		const keyString = applyBody[applyBodyKey];
		if (applyBodyKey !== "COUNT") {
			// check if mfield, a numerical field must be the case for verything except count
			this.validateKey(keyString, false, true);
		} else {
			this.validateKey(keyString, true, false);
		}

		this.applyrules.push([applyBodyKey, keyString, applykey]);
		if (this.validColumns.includes(applykey)) {
			throw new InsightError("Duplicate apply keys not allowed");
		}
		this.validColumns.push(applykey);
	}

	private validateAndFetchDs(): Dataset[] {
		const dataset: DatasetValue | undefined = this.DatasetInsight.get(this.dataset_id);
		const selectedDataset: Dataset[] = dataset?.getDataset() as Dataset[];
		try {
			selectedDataset[0].getField("uuid");
			return parseSections(selectedDataset);
			// horrible
		} catch {
			return parseRooms(selectedDataset);
		}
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
			const insightRes = this.completeAdditionalOptions(validQuery, result);
			if (insightRes.length > MAX_RESULTS) {
				throw new ResultTooLargeError();
			}
			return insightRes;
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

		const insightRes = this.completeAdditionalOptions(validQuery, result);

		return Promise.resolve(insightRes);
	}

	private completeAdditionalOptions(validQuery: any, result: Set<Dataset>): InsightResult[] {
		let finalResult: InsightResult[] = [];
		if (validQuery.TRANSFORMATIONS) {
			const insightRes = this.applyGroupby(validQuery.TRANSFORMATIONS, result); // group by specification, and apply
			const extractedRes = extractColumns(insightRes, this.columns);
			if (this.order === "" && this.orderKeys.length > 0) {
				finalResult = applySortDirectional(extractedRes, this.orderKeys, this.dir);
			} else {
				if (this.order !== "") {
					finalResult = applySort(extractedRes, this.order);
				} else {
					finalResult = extractedRes;
				}
			}
		} else {
			const temp: InsightResult[] = parseToInsightRes(Array.from(result), this.columns);
			const extractedRes = extractColumns(temp, this.columns);
			if (this.order === "" && this.orderKeys.length > 0) {
				finalResult = applySortDirectional(extractedRes, this.orderKeys, this.dir);
			} else {
				if (this.order !== "") {
					finalResult = applySort(extractedRes, this.order);
				} else {
					finalResult = extractedRes;
				}
			}
		}
		return finalResult;
	}

	private applyGroupby(query: any, result: Set<Dataset>): InsightResult[] {
		// reduce line, max 300
		return groupByApply(Array.from(result), this.applyrules, query.GROUP);
	}
	// repretitive iteration through sections... change later

	// get the valid dataset id needed
	// sets the dataset id for this query

	// COLUMNS must have ORDER key. if transformations present, cannot have normal room parameters
	// applykey ::= [^_]+ // One or more of any character, except underscore.
	// if we have TRANSFORMATIONS, we cant have empty strings, and underscores
	private async getDatasetIdValidateColumns(options: any): Promise<void> {
		if (!options.COLUMNS) {
			throw new InsightError("no COLUMNS, is required");
		}
		if (Object.keys(options).length > MAX_KEYS) {
			throw new InsightError("extra key in options");
		}

		const columns: string[] = options.COLUMNS;

		if (columns.length === 0 || options.ORDER === "") {
			throw new InsightError("need at least one column entry, and should not be empty");
		}
		if (options.ORDER) {
			this.validateOrder(options.ORDER);
			if (this.dir !== "") {
				for (const key of this.orderKeys) {
					if (!columns.includes(key)) {
						throw new InsightError("COLUMNS must include all keys of ORDER");
					}
				}
			}
		}
		this.pushColumns(columns);
		await Promise.resolve();
	}

	private pushColumns(columns: string[]): void {
		for (const column of columns) {
			if (typeof column !== "string") {
				throw new InsightError("invalid non string entry in COLUMNS");
			}
			if (this.groupIsPresent) {
				if (this.validColumns.includes(column)) {
					this.columns.push(column);
				} else {
					throw new InsightError("COLUMNS must include GROUP or applyKeys");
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
	}

	private validateOrder(order: any): void {
		if (!order) {
			throw new InsightError("ORDER canot be empty");
		}
		if (typeof order === "string") {
			if (order === "") {
				throw new InsightError("ORDER canot be empty");
			}
			this.order = order;
		} else {
			this.validateTransformationsOrder(order);
		}
		// no need to check if a valid key, since all columns will be valid keys. if not in it, its invalid
	}

	private validateTransformationsOrder(order: any): void {
		if (!order.dir || !order.keys) {
			throw new InsightError("DIR or KEYS missing in ORDER");
		}

		if (!Array.isArray(order.keys) || order.keys.length === 0 || Object.keys(order).length > MAX_KEYS) {
			throw new InsightError("KEYS should be non empty array");
		}
		for (const key of order.keys) {
			if (typeof key !== "string") {
				throw new InsightError("ORDER keys must be string");
			}
			if (this.groupIsPresent) {
				if (!this.validColumns.includes(key)) {
					throw new InsightError("if TRANSFORMATIONS present, all COLUMN keys must be from GROUP or APPLY " + key);
				}
			}
		}
		if (!VALID_SORT.includes(order.dir)) {
			throw new InsightError("dir must be down or up");
		}
		this.orderKeys = order.keys;
		this.dir = order.dir;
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

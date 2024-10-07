import { InsightError } from "./IInsightFacade";
import { Section } from "./InsightFacade";
import { QueryEngine } from "./QueryEngine";

export class Applier {
	public section: Section;

	private engine: QueryEngine;
	constructor(section: Section, engine: QueryEngine) {
		this.section = section;
		this.engine = engine;
	}

	public performQuery(query: any): boolean {
		if (Object.keys(query.WHERE).length === 0) {
			// trivially include this section
			return true;
		}

		if (typeof query.WHERE !== "object") {
			throw new InsightError("must be object");
		}

		const result: boolean = this.applyFilter(query.WHERE);
		// final result of query to whether include this seciton or not
		return result;
	}
	// a where
	private applyFilter(query: any): boolean {
		if (Object.keys(query).length === 0) {
			throw new InsightError("invalid query, empty object");
		}
		return this.switchStatement(query as Record<string, any>);
	}
	private switchStatement(queryObj: Record<string, any>): boolean {
		for (const filter of Object.keys(queryObj)) {
			switch (filter) {
				case "AND":
					return this.applyAnd(queryObj.AND);
				case "OR":
					return this.applyOr(queryObj.OR);
				case "NOT":
					return this.applyNot(queryObj.NOT); // switch the current state
				case "GT":
					return this.applyGt(queryObj.GT);
				case "LT":
					return this.applyLt(queryObj.LT);
				case "EQ":
					return this.applyEq(queryObj.EQ);
				case "IS":
					return this.applyIs(queryObj.IS);
				default:
					throw new InsightError("invalid filter key");
			}
		}
		throw new InsightError("no keys in querObj");
	}

	// a list of objects (filters)
	private applyAnd(filterlist: any[]): boolean {
		if (!Array.isArray(filterlist) || filterlist === null) {
			throw new InsightError("AND must have entries");
		}
		for (const filter of filterlist) {
			const filterRes = this.applyFilter(filter);
			if (!filterRes) {
				return false;
			}
		}
		return true;
	}

	private applyNot(notquery: any): boolean {
		if (typeof notquery !== "object" || notquery === null) {
			throw new InsightError("NOT must have entries");
		}
		if (Object.keys(notquery).length !== 1) {
			throw new InsightError("NOT must only have one key");
		}
		// apply NOT
		return !this.applyFilter(notquery);
	}

	private applyOr(filterlist: any[]): boolean {
		if (!Array.isArray(filterlist) || filterlist === null) {
			throw new InsightError("OR must have entries");
		}

		// true by default??
		let result = false;
		if (filterlist.length === 0) {
			throw new InsightError("OR must have entries");
		}

		for (const filter of filterlist) {
			result = this.applyFilter(filter) || result;
			if (result) {
				return true;
			}
		}
		return result;
	}

	private applyGt(gtquery: any): boolean {
		// repeated code from IS
		const result: (string | number)[] = this.validateMCompatator(gtquery);

		// sussy

		const mkey: string = result[0] as string;
		const inputnumber = result[1];

		// greater than only

		return this.section.getField(mkey) > inputnumber;
	}
	private applyLt(ltquery: any): boolean {
		// repeated code from IS
		const result: (string | number)[] = this.validateMCompatator(ltquery);

		// sussy
		const mkey: string = result[0] as string;
		const inputnumber = result[1];

		// less than only
		return this.section.getField(mkey) < inputnumber;
	}

	private applyEq(eqquery: any): boolean {
		// repeated code from IS
		const result: (string | number)[] = this.validateMCompatator(eqquery);

		// sussy
		const mkey: string = result[0] as string;
		const inputnumber = result[1];

		return this.section.getField(mkey) === inputnumber;
	}

	private applyIs(isquery: any): boolean {
		if (typeof isquery !== "object" || isquery === null) {
			throw new InsightError("IS must have object entry: " + isquery);
		}

		const keys = Object.keys(isquery);
		if (keys.length !== 1) {
			throw new InsightError("IS must only have one key");
		}

		let inputstring = "";
		let skey = "";
		for (const key of keys) {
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
		this.engine.validateKey(skey, false, false);
		return this.applyWildcard(skey, inputstring);
	}
	private applyWildcard(skey: string, inputstring: string): boolean {
		const sectionValue = this.section.getField(skey.split("_")[1]);
		if (inputstring.slice(1, -1).includes("*")) {
			throw new InsightError("invalid wildcard");
		}
		if (inputstring.startsWith("*") && inputstring.endsWith("*")) {
			const search = inputstring.slice(1, -1);
			return sectionValue.includes(search);
		} else if (inputstring.startsWith("*")) {
			const search = inputstring.slice(1);
			return sectionValue.endsWith(search);
		} else if (inputstring.endsWith("*")) {
			const search = inputstring.slice(0, -1);
			return sectionValue.startsWith(search);
		}
		return sectionValue === inputstring;
	}

	// query must be an mcomparator query
	private validateMCompatator(query: any): (string | number)[] {
		if (typeof query !== "object" || query === null) {
			throw new InsightError("EQ must have object entry");
		}
		const keys = Object.keys(query);

		if (keys.length !== 1) {
			throw new InsightError("EQ must only have one key");
		}

		let inputnumber = 0;
		let mkey = "";
		for (const key of keys) {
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
		const key = mkey.split("_")[1];
		return [key, inputnumber];
	}
}

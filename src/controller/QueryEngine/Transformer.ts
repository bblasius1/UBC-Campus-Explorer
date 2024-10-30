import { Dataset } from "../DatasetEngine";
import Decimal from "decimal.js";
import { InsightResult } from "../IInsightFacade";
import { DECIMAL_PLACE, VALID_MFIELDS } from "./Constants";

export interface Triplet<T, U, K> {
	first: T;
	second: U;
	third: K
}
export type Aggregator<Dataset> = (values: Dataset[]) => number;

type AggregationFunction = (values: any[]) => number;

const ruleNameIdx = 2;
const Aggregations: Record<string, AggregationFunction> = {

	MAX: (values: number[]): number => {
		return Math.max(...values);
	},

	MIN: (values: number[]): number => {
		return Math.min(...values);
	},

	AVG: (values: number[]): number => {
		let sum = new Decimal(0);
		values.forEach((val : number) => {
			const dec = new Decimal(val);
			sum = Decimal.add(sum, dec.toFixed(DECIMAL_PLACE));
		});
		return Number((sum.toNumber() / values.length).toFixed(DECIMAL_PLACE));
	},

	SUM: (values: number[]): number => {
		const sum = values.reduce((acc, val) => acc + val, 0);
		return Number(sum.toFixed(DECIMAL_PLACE));
	},

	COUNT: (values: any[]): number => {
		const uniqueValues = new Set(values);
		return uniqueValues.size;
	},
};

function extractKeys(data : Dataset[], groups : string[]) : Record<string, Dataset[]> {
	const grouped: Record<string, Dataset[]> = {};
	for (const item of data) {
		const combinedKey = groups.map((key) => 
			item.getField(key.split("_")[1])).join("*_*");
		if (!grouped[combinedKey]) {
			grouped[combinedKey] = [];
		}
		grouped[combinedKey].push(item);
	}
	return grouped;
}

export function groupByApply(data: Dataset[], applys: [string, string, string][], groups: string[]) : InsightResult[] {
	const grouped: Record<string, Dataset[]> = extractKeys(data, groups);
	const result: InsightResult[] = [];
	// iterate through each group
	for (const key of Object.keys(grouped)) {
		const groupData = grouped[key];
		const resultItem: Record<string, any> = {};
		const groupValues = key.split("*_*");
		// for each gorup
		groups.forEach((group, idx) => {
			// console.log("value", groupValues[idx])
			if (VALID_MFIELDS.includes(group.split("_")[1])) {
				resultItem[group] = Number(groupValues[idx]);
			} else {
				resultItem[group] = groupValues[idx];
			}
		});

		// iterate through each rule
		for (const rule of applys) {
			const ruleFunc = rule[0];
			const field = rule[1];
			const ruleName = rule[ruleNameIdx];
			const fieldValues = groupData.map((item) => item.getField(field.split("_")[1]));
			resultItem[ruleName] = Aggregations[ruleFunc](fieldValues);
		}

		result.push(resultItem);
	}

	return result;
}

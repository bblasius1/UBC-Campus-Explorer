import { InsightError, InsightResult, ResultTooLargeError } from "./IInsightFacade";
import { DatasetValue } from "./InsightFacade";
import { Applier } from "./Applier";
import { Section } from "./SectionEngine";
import { Dataset } from "./DatasetEngine";
import { Room } from "./RoomUtils";

  
export type Aggregator<Dataset> = (values: Dataset[]) => number;
export type GroupByResult = { [key: string]: any }[];  // Array of grouped results

export function multiGroupBy<Dataset>(
	array: Dataset[],
	keyNames: (keyof Dataset)[],  // Array of keys to group by
	applies: { [key: string]: Aggregator<Dataset> }
  ): GroupByResult {
	const grouped: { [key: string]: Dataset[] } = {};
  
	for (const item of array) {
	  const compositeKey = keyNames.map((key) => item[key]).join("_"); // Composite key for internal grouping
	  if (!grouped[compositeKey]) {
		grouped[compositeKey] = [];
	  }
	  grouped[compositeKey].push(item);
	}
  
	const result: GroupByResult = Object.values(grouped).map((groupItems) => {
	  const groupResult: { [key: string]: any } = {};
  
	  keyNames.forEach((key) => {
		groupResult[key as string] = groupItems[0][key]; // Take the key value from the first item in the group
	  });
  
	  for (const [applyKey, aggregator] of Object.entries(applies)) {
		groupResult[applyKey] = aggregator(groupItems);
	  }
  
	  return groupResult;
	});
  
	return result;
  }
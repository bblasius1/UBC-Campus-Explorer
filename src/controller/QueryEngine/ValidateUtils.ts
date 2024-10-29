import { Dataset } from "../DatasetEngine";
import { InsightResult } from "../IInsightFacade";
import { Room } from "../RoomUtils";
import { Section } from "../SectionEngine";

export function applySort(grouped : InsightResult[],displayColumns : string[], order : string) : InsightResult[] {
    const temp: InsightResult[] = [];
    grouped.forEach((section: InsightResult) => {
        const record: InsightResult = {};
        for (const key of displayColumns) {
            // difference betwen of vs in
            record[key] = section[key];
        }
        temp.push(record);
    });
    temp.sort((sect1: InsightResult, sect2: InsightResult) => {
        const val1 = sect1[order];
        const val2 = sect2[order];
        return (val1 < val2 ? -1 : val1 > val2 ? 1 : 0);
    });
    return temp;
}


export function extractColumns(insighresult : InsightResult[], columns : string[]) : InsightResult[] {
    const temp :InsightResult[] = [];
    insighresult.forEach((section: InsightResult) => {
        const record: InsightResult = {};
        for (const key of columns) {
            // difference betwen of vs in
            record[key] = section[key];
        }
        temp.push(record);
    });
    return temp;
}
export function applySortDirectional(temp : InsightResult[], keys : string[], dir : string) : InsightResult[] {
    if (keys.length !== 0) {
        temp.sort((sect1: InsightResult, sect2: InsightResult) => {
            let val1 = sect1[keys[0]];
            let val2 = sect2[keys[0]];
            let i = 1;
            while (val1 === val2 && i < keys.length) {
                val1 = sect1[keys[i]];
                val2 = sect1[keys[i]];
                i++;
            }
    
            if (dir === "UP") {
                return (val1 < val2 ? -1 : val1 > val2 ? 1 : 0);
            } else {             // no need to handle other case or throw error, because we have validated
                return (val1 > val2 ? -1 : val1 < val2 ? 1 : 0);
            }
        });
    }
    return temp;
}

export function parseRooms(rooms: Dataset[]): Dataset[] {
    return rooms.map((room: any) => {
        return new Room(
            room.fullname,
            room.shortname,
            room.number,
            room.name,
            room.address,
            Number(room.lat),
            Number(room.lon),
            room.seats,
            room.type,
            room.furniture,
            room.href
        );
    });
}

export function parseToInsightRes(data:  Dataset[], id : string, columns : string[]) : InsightResult[] {
    const temp : InsightResult[] = [];
    data.forEach((section: Dataset) => {
        const record: Record<string, string | number> = {};
        for (const key of columns) {
            // difference betwen of vs in
            const stringKey: string = key.valueOf();
            const field = key.split("_")[1];
            record[stringKey] = section.getField(field);
        }
        temp.push(record);
    });
   
    return temp;
}
export function parseSections(sections: Dataset[]): Dataset[] {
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
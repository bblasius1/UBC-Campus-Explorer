import { Dataset } from "../DatasetEngine";
import { InsightResult } from "../IInsightFacade";
import { Room } from "../RoomUtils";
import { Section } from "../SectionEngine";


export function applyOptionsOrder(sections: Dataset[], order : string, columns : string[]): InsightResult[] {
    // InsightResult[] is an list with {skey : string} or {mkey : number}
    const temp: InsightResult[] = [];

    sections.forEach((section: Dataset) => {
        const record: Record<string, string | number> = {};

        for (const key of columns) {
            // difference betwen of vs in
            const stringKey: string = key.valueOf();
            const field = key.split("_")[1];
            record[stringKey] = section.getField(field);
        }
        temp.push(record);
    });

    if (order !== "") {
        temp.sort((sect1: InsightResult, sect2: InsightResult) => {
            const val1 = sect1[order];
            const val2 = sect2[order];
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
export function parseRooms(rooms: Dataset[]): Dataset[] {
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
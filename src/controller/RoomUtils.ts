import { Dataset } from "./DatasetEngine";
import * as http from "http";
import { InsightError } from "./IInsightFacade";

class GeoLocation {
	public readonly lat?: number;
	public readonly lon?: number;
	public readonly error?: string;

	constructor(lat: number, lon: number, errorVar: string) {
		this.lat = lat;
		this.lon = lon;
		this.error = errorVar;
	}
}

export class Room implements Dataset {
	public fullname: string; // done
	public shortname: string; // done
	public number: string; // done
	public name: string; // done (shortname_number)
	public address: string; // done
	public lat: number; // done
	public lon: number; // done
	public seats: number; // done
	public type: string; // done
	public furniture: string; // done
	public href: string; // not sure

	constructor(
		fullname: string,
		shortname: string,
		number: string,
		name: string,
		address: string,
		lat: number,
		lon: number,
		seats: number,
		type: string,
		furniture: string,
		href: string
	) {
		this.fullname = fullname;
		this.shortname = shortname;
		this.number = number;
		this.name = name;
		this.address = address;
		this.lat = lat;
		this.lon = lon;
		this.seats = seats;
		this.type = type;
		this.furniture = furniture;
		this.href = href;
	}

	// i didnt want to do this but since setup not as a object
	// will deal with this later!!!
	// public getField(field: string): any {
	// 	switch (field) {
	// 		case "fullname":
	// 			return this.fullname;
	// 		case "shortname":
	// 			return this.shortname;
	// 		case "number":
	// 			return this.number;
	// 		case "name":
	// 			return this.name;
	// 		case "address":
	// 			return this.address;
	// 		case "dept":
	// 			return this.Subject;
	// 		case "id":
	// 			return this.Course;
	// 		case "instructor":
	// 			return this.Professor;
	// 		case "title":
	// 			return this.Title;
	// 		case "uuid":
	// 			return this.id;
	// 		default:
	// 			throw new InsightError(`Invalid field "${field}".`);
	// 	}
	// }
}

// move building
export class Building {
	private fullname: string;
	private shortname: string;
	private address: string;
	private lat: number;
	private lon: number;
	private link: string;

	constructor(fullname: string, shortname: string, address: string, lat: number, lon: number, link: string) {
		this.fullname = fullname;
		this.shortname = shortname;
		this.address = address;
		this.lat = lat;
		this.lon = lon;
		this.link = link;
	}

	public getFullname(): string {
		return this.fullname;
	}

	public getShortname(): string {
		return this.shortname;
	}

	public getAddress(): string {
		return this.address;
	}

	public getLat(): number {
		return this.lat;
	}

	public getLon(): number {
		return this.lon;
	}

	public getLink(): string {
		return this.link;
	}
}

export class RoomUtils {
	private tableNode: any = null;
	private tableFound = false;

	// do something with table, check if it is either table for building or room
	public getTableNode(): any {
		return this.tableNode;
	}

	private findDeepestTable(node: any, listOfValidClasses: any): void {
		if (this.tableFound) {
			return;
		}
		if (!node.childNodes) {
			return;
		}
		for (const child of node.childNodes) {
			if (this.tableFound) {
				if (!this.tableNode) {
					this.tableNode = node;
				}
				return;
			}
			this.findValidtd(child, listOfValidClasses);
		}
	}

	// should receive tr as node, listofValidClasses as enum
	public isValidtr(tr: any, listOfValidClasses: any): boolean {
		for (const child of tr.childNodes) {
			if (this.isValidTdIndex(child, listOfValidClasses)) {
				return true;
			}
		}
		return false;
	}

	public findValidtd(node: any, listOfValidClasses: any): void {
		if (node.nodeName === "table") {
			this.findDeepestTable(node, listOfValidClasses);
		}
		if (this.tableFound) {
			return;
		}
		if (!node.childNodes) {
			return;
		}
		for (const child of node.childNodes) {
			if (this.tableFound) {
				return;
			}
			if (child.nodeName === "td" && this.isValidTdIndex(child, listOfValidClasses)) {
				this.tableFound = true;
				return;
			} else {
				this.findValidtd(child, listOfValidClasses);
			}
		}
	}

	private isValidTdIndex(td: any, listofValidClasses: any): boolean {
		if (td.nodeName !== "td") {
			return false;
		}
		for (const attr of td.attrs) {
			if (
				attr.name === "class" &&
				Object.values(listofValidClasses).includes(attr.value as typeof listofValidClasses)
			) {
				return true;
			}
		}
		return false;
	}

	public async fetchGeolocation(address: string): Promise<GeoLocation> {
		const encodedAddress = encodeURIComponent(address);
		const url = "http://cs310.students.cs.ubc.ca:11316/api/v1/project_team210/" + encodedAddress;
		const geoLocationData = await this.fetchJson(url).catch(() => {
			throw new InsightError("URL Not working");
		});
		const geoLocation = new GeoLocation(geoLocationData.lat, geoLocationData.lon, geoLocationData.error);
		return geoLocation;
	}

	public async fetchJson(url: string): Promise<any> {
		return new Promise((resolve, reject) => {
			const urlObj = new URL(url);
			const options: http.RequestOptions = {
				hostname: urlObj.hostname,
				port: urlObj.port,
				path: urlObj.pathname + urlObj.search,
				method: "GET",
			};
			const req = http.get(options).on("error", (err: Error) => {
				reject(err);
			});

			req.end();

			req.once("response", (res: http.IncomingMessage) => {
				let data = "";

				res.on("data", (chunk: string) => {
					data += chunk;
				});

				res.on("end", () => {
					try {
						const jsonData = JSON.parse(data);
						resolve(jsonData);
					} catch (error) {
						reject(error);
					}
				});
			});
		});
	}
}

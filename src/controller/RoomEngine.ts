import { Dataset, DatasetEngine } from "./DatasetEngine";

import { InsightError } from "./IInsightFacade";
import * as parse5 from "parse5";
import JSZip from "jszip";
import { Room, RoomUtils, Building } from "./RoomUtils";

enum ValidClassFortdIndex {
	FULLNAME = "views-field views-field-title",
	SHORTNAME = "views-field views-field-field-building-code",
	ADDRESS = "views-field views-field-field-building-address",
}
enum ValidClassFortdBuilding {
	NUMBER = "views-field views-field-field-room-number",
	SEATS = "views-field views-field-field-room-capacity",
	TYPE = "views-field views-field-field-room-type",
	FURNITURE = "views-field views-field-field-room-furniture",
}

export class RoomEngine extends DatasetEngine {
	private indexTable: any = null;
	private buildingTable: any = null;
	private buildingsSet: Map<string, Building> = new Map<string, Building>();
	private roomArray: Room[] = [];
	private roomUtil: RoomUtils = new RoomUtils();
	private currentBuilding: Building | null = null;

	protected async UnzipContent(): Promise<JSZip> {
		const fromJSZip: JSZip = await super.UnzipContent();
		const indexPath = "index.htm";
		let index: string | null = null;
		try {
			index = await fromJSZip.files[indexPath].async("string");
		} catch {
			throw new InsightError("No Index.htm");
		}
		if (index) {
			const indexParsed = parse5.parse(index);
			// get RoomIndexEngine
			await this.parseIndex(indexParsed);
			// save memory
			fromJSZip.remove(indexPath);
		} else {
			throw new InsightError("No Index.htm");
		}
		return fromJSZip;
	}

	protected async parseIndex(indexParsed: any): Promise<void> {
		if (!indexParsed.childNodes) {
			// even though it is table, the info it has no children would make table invalid
			return;
		}
		this.roomUtil = new RoomUtils();
		this.roomUtil.findValidtd(indexParsed, ValidClassFortdIndex);
		// this.findValidtd(indexParsed, ValidClassFortdIndex); // find table node
		this.indexTable = this.roomUtil.getTableNode();
		if (!this.indexTable) {
			throw new InsightError("Invalid Index.htm"); // table node not found
		}
		await this.doSomethingWithValidTable(this.indexTable, ValidClassFortdIndex);
	}

	private async doSomethingWithValidTable(indexTable: any, listOfValidClasses: any): Promise<void> {
		if (!indexTable.childNodes) {
			return;
		}
		const promiseArray: Promise<void>[] = [];
		for (const child of indexTable.childNodes) {
			if (child.nodeName === "tr" && this.roomUtil.isValidtr(child, listOfValidClasses)) {
				// check the tr contains valid td
				promiseArray.push(this.makeBuildingWithTr(child));
			} else {
				promiseArray.push(this.doSomethingWithValidTable(child, listOfValidClasses));
			}
		}
		await Promise.all(promiseArray);
	}

	private async makeBuildingWithTr(node: any): Promise<void> {
		let fullName: string | null = null;
		let code: string | null = null;
		let address: string | null = null;
		let link: string | null = null;
		for (const child of node.childNodes) {
			if (child.nodeName === "td" && child.attrs) {
				let classVal = "";
				for (const attr of child.attrs) {
					if (attr.name === "class") {
						classVal = attr.value;
					}
				}
				switch (classVal) {
					case ValidClassFortdIndex.FULLNAME:
						fullName = this.getFullname(child);
						link = this.getLink(child);
						continue;
					case ValidClassFortdIndex.SHORTNAME:
						code = this.getCode(child);
						continue;
					case ValidClassFortdIndex.ADDRESS:
						address = this.getCode(child);
						continue;
					default:
						continue;
				}
			}
		}
		if (fullName !== null && code !== null && address !== null && link !== null) {
			// Contains every field which can be used in a rooms query (at least for building)
			await this.setBuilding(fullName, code, address, link);
		}
	}

	private async setBuilding(fullname: string, shortname: string, address: string, link: string): Promise<void> {
		try {
			const geoLocation = await this.roomUtil.fetchGeolocation(address);
			if (geoLocation.lat && geoLocation.lon) {
				// I just changed this line
				// The requested room's geolocation request returns successfully
				// with assumption, which also written on the spec that index.htm always in the root file
				const characterToBeScliced = 2;
				this.buildingsSet.set(
					link.startsWith("./") ? link.slice(characterToBeScliced) : link,
					new Building(
						fullname,
						shortname,
						address,
						geoLocation.lat, // and here
						geoLocation.lon, // and here
						link
					)
				);
			}
			return;
		} catch {
			// Building cause error when request address, not added
			return;
		}
	}

	private getFullname(node: any): string {
		for (const child of node.childNodes) {
			if (child.nodeName === "a") {
				for (const childOfa of child.childNodes) {
					if (childOfa.nodeName === "#text") {
						return childOfa.value;
					}
				}
			}
		}
		return "";
	}

	private getLink(node: any): string {
		for (const child of node.childNodes) {
			if (child.nodeName === "a" && child.attrs) {
				for (const attr of child.attrs) {
					if (attr.name === "href") {
						return attr.value;
					}
				}
			}
		}
		return "";
	}

	private getCode(node: any): string {
		for (const child of node.childNodes) {
			if (child.nodeName === "#text") {
				return child.value.replace(/\s+/g, " ").trim();
			}
		}
		return "";
	}

	private makeRoomWithTr(node: any): void {
		let roomNumber: string | null = null;
		let seats: number | null = null;
		let type: string | null = null;
		let furniture: string | null = null;
		let href: string | null = null;
		for (const child of node.childNodes) {
			if (child.nodeName === "td" && child.attrs) {
				let classVal = "";
				for (const attr of child.attrs) {
					if (attr.name === "class") {
						classVal = attr.value;
					}
				}
				switch (classVal) {
					case ValidClassFortdBuilding.NUMBER:
						roomNumber = this.getFullname(child);
						href = this.getLink(child);
						continue;
					case ValidClassFortdBuilding.SEATS:
						seats = Number(this.getCode(child)); // maybe weak
						continue;
					case ValidClassFortdBuilding.TYPE:
						type = this.getCode(child);
						continue;
					case ValidClassFortdBuilding.FURNITURE:
						furniture = this.getCode(child);
						continue;
					default:
						continue;
				}
			}
		}
		this.makeRoom(roomNumber, seats, type, furniture, href);
	}

	private makeRoom(
		roomNumber: string | null,
		seats: number | null,
		type: string | null,
		furniture: string | null,
		href: string | null
	): void {
		if (
			roomNumber !== null &&
			seats !== null &&
			type !== null &&
			furniture !== null &&
			href !== null &&
			this.currentBuilding
		) {
			this.roomArray.push(
				new Room(
					this.currentBuilding.getFullname(),
					this.currentBuilding.getShortname(),
					roomNumber,
					this.currentBuilding.getShortname() + "_" + roomNumber,
					this.currentBuilding.getAddress(),
					this.currentBuilding.getLat(),
					this.currentBuilding.getLon(),
					seats,
					type,
					furniture,
					href
				)
			);
		}
	}

	protected isInvalidPath(courses: string): boolean {
		return !courses.endsWith(".htm");
	}

	private doSomethingWithValidTableBuilding(indexTable: any, listOfValidClasses: any): void {
		if (!indexTable.childNodes) {
			return;
		}
		for (const child of indexTable.childNodes) {
			if (child.nodeName === "tr" && this.roomUtil.isValidtr(child, listOfValidClasses)) {
				// check the tr contains valid td
				this.makeRoomWithTr(child);
			} else {
				this.doSomethingWithValidTableBuilding(child, listOfValidClasses);
			}
		}
	}

	protected createDatasetArray(eachFileInString: [string, string]): Dataset[] {
		if (!this.buildingsSet.has(eachFileInString[0])) {
			const emptyArray: Room[] = [];
			return emptyArray;
		}
		this.roomUtil = new RoomUtils(); // must be new
		// set building for now, we know it always
		this.currentBuilding = this.buildingsSet.get(eachFileInString[0]) as Building;
		// reach here, means there is an href in index goinf to thia building
		const buildingParsed = parse5.parse(eachFileInString[1]);
		this.roomUtil.findValidtd(buildingParsed, ValidClassFortdBuilding);
		this.buildingTable = this.roomUtil.getTableNode();
		if (!this.buildingTable) {
			const emptyArray: Room[] = [];
			return emptyArray;
		}
		if (!this.indexTable) {
			throw new InsightError("Invalid Index.htm"); // table node not found
		}
		this.doSomethingWithValidTableBuilding(this.buildingTable, ValidClassFortdBuilding);
		const toReturn: Room[] = this.roomArray;
		this.roomArray = [];
		return toReturn;
	}

	public pushDataset(result: Room[], toInput: any): void {
		result.push(
			new Room(
				toInput.fullName,
				toInput.shortname,
				toInput.number,
				toInput.name,
				toInput.address,
				toInput.lat,
				toInput.lon,
				toInput.seats,
				toInput.type,
				toInput.furniture,
				toInput.href
			)
		);
	}
}

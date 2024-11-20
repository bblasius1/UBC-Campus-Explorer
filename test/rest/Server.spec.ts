import { expect } from "chai";
import request, { Response } from "supertest";
import { StatusCodes } from "http-status-codes";
import Log from "@ubccpsc310/folder-test/build/Log";
import Server from "../../src/rest/Server";
import { clearDisk } from "../TestUtil";
import * as fs from "fs-extra";

// buffer none 64
async function getContentFromArchivesBuffer(name: string): Promise<Buffer> {
	const toReturn = await fs.readFile("test/resources/archives/" + name);
	return toReturn;
}

const testPort = 8080;
describe("Facade C3", function () {
	const server: Server = new Server(testPort);
	let CPSC110Valid: Buffer;
	let CPSCSValid: Buffer;
	let SECTION: Buffer;
	let ROOM: Buffer;
	before(async function () {
		CPSC110Valid = await getContentFromArchivesBuffer("CPSC110Valid.zip");
		CPSCSValid = await getContentFromArchivesBuffer("CPSCSvalid.zip");
		SECTION = await getContentFromArchivesBuffer("pair.zip");
		ROOM = await getContentFromArchivesBuffer("campus.zip");
		await server.start();
	});

	after(async function () {
		await server.stop();
		await clearDisk();
	});

	beforeEach(async function () {
		// might want to add some process logging here to keep track of what is going on
		await clearDisk();
	});

	afterEach(async function () {
		// might want to add some process logging here to keep track of what is going on
		await clearDisk();
	});

	// Sample on how to format PUT requests
	it("PUT and DELETE test for courses dataset success", async function () {
		const SERVER_URL = "http://localhost:" + testPort;
		const PUTENDPOINT_URL = "/dataset/CsClass/sections";
		const DELETEENDPOINT_URL = "/dataset/CsClass";
		const ZIP_FILE_DATA = CPSCSValid;

		try {
			await request(SERVER_URL)
				.put(PUTENDPOINT_URL)
				.send(ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["CsClass"] });
				});
			return await request(SERVER_URL)
				.delete(DELETEENDPOINT_URL)
				.then(function (res: Response) {
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: "CsClass" });
				})
				.catch(function () {
					// some logging here please!
					expect.fail();
				});
		} catch {
			expect.fail();
			// and some more logging here!
		}
	});

	it("PUT and GET test for courses dataset 2", async function () {
		const SERVER_URL = "http://localhost:" + testPort;
		const ENDPOINT1_URL = "/dataset/CsClass/sections";
		const ENDPOINT2_URL = "/dataset/cs110Class/sections";
		const ENDPOINT_GET = "/datasets";

		try {
			await request(SERVER_URL)
				.put(ENDPOINT1_URL)
				.send(CPSCSValid)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["CsClass"] });
				});
			await request(SERVER_URL)
				.put(ENDPOINT2_URL)
				.send(CPSC110Valid)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["CsClass", "cs110Class"] });
				});
			return await request(SERVER_URL)
				.get(ENDPOINT_GET)
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({
						result: [
							{ id: "CsClass", kind: "sections", numRows: 1111 },
							{ id: "cs110Class", kind: "sections", numRows: 58 },
						],
					});
				})
				.catch(function () {
					// some logging here please!
					expect.fail();
				});
		} catch {
			expect.fail();
			// and some more logging here!
		}
	});

	it("PUT twice so fail", async function () {
		const SERVER_URL = "http://localhost:" + testPort;
		const PUTENDPOINT_URL = "/dataset/CsClass/sections";
		const ZIP_FILE_DATA = CPSCSValid;

		try {
			await request(SERVER_URL)
				.put(PUTENDPOINT_URL)
				.send(ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["CsClass"] });
				});
			await request(SERVER_URL)
				.put(PUTENDPOINT_URL)
				.send(ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function () {
					// some logging here please!
					expect.fail();
				})
				.catch(function (err) {
					Log.error(err);
				});
		} catch {
			expect.fail();
			// and some more logging here!
		}
	});

	it("DELETE Invalid ID", async function () {
		const SERVER_URL = "http://localhost:" + testPort;
		const DELETEENDPOINT_URL = "/dataset/Cs_Class";

		try {
			await request(SERVER_URL)
				.delete(DELETEENDPOINT_URL)
				.then(function (_: Response) {
					expect.fail();
				})
				.catch(function (err) {
					// some logging here please!
					Log.error(err);
				});
		} catch {
			expect.fail();
			// and some more logging here!
		}
	});

	// POST
	it("Success Query", async function () {
		const DATA_QUERY = await fs.readJSON("./test/resources/queries/valid/duplicate_options.json");
		const SERVER_URL = "http://localhost:" + testPort;
		const POSTQUERY_URL = "/query";
		const SEND_DATA = DATA_QUERY.input;

		const EXPECTED = DATA_QUERY.expected;
		const PUTENDPOINT_URL = "/dataset/sections/sections";
		const ZIP_FILE_DATA = SECTION;
		try {
			await request(SERVER_URL)
				.put(PUTENDPOINT_URL)
				.send(ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["sections"] });
				});
			await request(SERVER_URL)
				.post(POSTQUERY_URL)
				.send(SEND_DATA)
				.set("Content-Type", "application/json")
				.then(function (res: Response) {
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body.result).to.have.deep.members(EXPECTED);
				})
				.catch(function () {
					// some logging here please!
					// Log.error(err);
					expect.fail();
				});
		} catch {
			//Log.error(err);
			expect.fail();
			// and some more logging here!
		}
	});

	it("Test Querry for search feature", async function () {
		const DATA_QUERY = await fs.readJSON("./test/resources/queries/valid/forQueryRoomName.json");
		const SERVER_URL = "http://localhost:" + testPort;
		const POSTQUERY_URL = "/query";
		const SEND_DATA = DATA_QUERY.input;

		const EXPECTED = DATA_QUERY.expected;
		const PUTENDPOINT_URL = "/dataset/rooms/rooms";
		const ZIP_FILE_DATA = ROOM;
		try {
			await request(SERVER_URL)
				.put(PUTENDPOINT_URL)
				.send(ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["rooms"] });
				});
			await request(SERVER_URL)
				.post(POSTQUERY_URL)
				.send(SEND_DATA)
				.set("Content-Type", "application/json")
				.then(function (res: Response) {
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body.result).to.have.deep.members(EXPECTED);
				})
				.catch(function () {
					// some logging here please!
					// Log.error(err);
					expect.fail();
				});
		} catch (err) {
			Log.error(err);
			expect.fail();
			// and some more logging here!
		}
	});

	it("Fail Query", async function () {
		const DATA_QUERY = await fs.readJSON("./test/resources/queries/invalid/is2key.json");
		const SERVER_URL = "http://localhost:" + testPort;
		const POSTQUERY_URL = "/query";
		const SEND_DATA = DATA_QUERY.input;
		const PUTENDPOINT_URL = "/dataset/sections/sections";
		const ZIP_FILE_DATA = CPSC110Valid;
		try {
			await request(SERVER_URL)
				.put(PUTENDPOINT_URL)
				.send(ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: ["sections"] });
				});
			await request(SERVER_URL)
				.post(POSTQUERY_URL)
				.send(SEND_DATA)
				.set("Content-Type", "application/json")
				.then(function (_: Response) {
					expect.fail();
				})
				.catch(function (err) {
					// some logging here please!
					Log.error(err);
				});
		} catch {
			expect.fail();
			// and some more logging here!
		}
	});
	it("echo", async function () {
		const SERVER_URL = "http://localhost:" + testPort;
		const ENDPOINT_GET = "/echo/hello";
		try {
			return await request(SERVER_URL)
				.get(ENDPOINT_GET)
				.then(function (res: Response) {
					// some logging here please!
					expect(res.status).to.be.equal(StatusCodes.OK);
					expect(res.body).to.deep.equal({ result: "hello...hello" });
				})
				.catch(function () {
					// some logging here please!
					expect.fail();
				});
		} catch {
			expect.fail();
			// and some more logging here!
		}
	});

	// The other endpoints work similarly. You should be able to find all instructions in the supertest documentation
});

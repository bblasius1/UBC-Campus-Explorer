import { IRoom, DistanceInfo } from "./typesConstants";

// Chatgpt generated code has been used partially for scafolding
// n!, but n < 6
export function tspBruteForce(
    locations: IRoom[],
    travelTimes: { [id: string]: DistanceInfo; }): { path: IRoom[], travelTime: number, distance : number } {
  
    console.log("Performing brute force, times:", travelTimes);

    // get all possible paths
    const paths = getPermutations(locations);
    let minTravelTime = Infinity;
    let shortestPath: IRoom[] = [];
  
    // not using distance into factor,
    let minDistance = 0;
    // take minimum of them
    for (const path of paths) {
      const pathInfo = calculateTravelDistanceTime(path, travelTimes);
      if (pathInfo.travelTime < minTravelTime) {
        minTravelTime = pathInfo.travelTime;
        minDistance = pathInfo.distance;
        shortestPath = path;
      }
    }  
    return { path: shortestPath, travelTime: minTravelTime, distance: minDistance };
}


  // given a path, calculate its total path using travel Times
export function calculateTravelDistanceTime(path: IRoom[], travelTimes : { [id: string]: DistanceInfo; }): {travelTime: number, distance: number}{
    let totalTravelTime = 0;
    let totalDistance = 0;
    console.log(travelTimes);
    for (let i = 0; i < path.length - 1; i++) {
        const startRoom = path[i];
        const endRoom = path[i + 1];
        const key = `${startRoom.rooms_shortname}-${endRoom.rooms_shortname}`;
        const reverseKey = `${endRoom.rooms_shortname}-${startRoom.rooms_shortname}`;

        const distanceInfo = travelTimes[key] || travelTimes[reverseKey];
        if (!distanceInfo) {
            totalTravelTime += Infinity;
        } else {
            totalTravelTime += distanceInfo.durationNumber;
            totalDistance += distanceInfo.distanceNumber;
        }
    }
    return {travelTime: totalTravelTime, distance: totalDistance};
}

// get all possible paths
function getPermutations(array: IRoom[]): IRoom[][] {
    if (array.length === 1) return [array];
    const perms: IRoom[][] = [];
    for (let i = 0; i < array.length; i++) {
        const current = array[i];
        const remaining = array.slice(0, i).concat(array.slice(i + 1));
        const remainingPerms = getPermutations(remaining);
        remainingPerms.forEach(perm => perms.push([current, ...perm]));
    }
    return perms;
}
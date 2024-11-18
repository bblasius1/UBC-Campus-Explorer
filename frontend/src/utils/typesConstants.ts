
export const UBC_LAT_LON = {
    lat: 49.2640, 
    lng: -123.2500,
};

export interface IBuilding {
  [name: string]: { lat: number, lng: number };
}


export interface DistanceInfo {
  id: string; // formatted `startRoom-endRoom`
  startRoom: IRoom;
  endRoom: IRoom;
  distanceText: string;
  durationText: string;
  distanceNumber: number;
  durationNumber: number;
  response: google.maps.DirectionsResult,
}

export type IRoom = Record<string, string | number>;
  
export const buildings: IBuilding = {
    ALRD: { lat: 49.2699, lng: -123.25318 },
    ANSO: { lat: 49.26958, lng: -123.25741 },
    AERL: { lat: 49.26372, lng: -123.25099 },
    AUDX: { lat: 49.2666, lng: -123.25655 },
    BIOL: { lat: 49.26479, lng: -123.25249 },
    BRKX: { lat: 49.26862, lng: -123.25237 },
    BUCH: { lat: 49.26826, lng: -123.25468 },
    CIRS: { lat: 49.26207, lng: -123.25314 },
    CHBE: { lat: 49.26228, lng: -123.24718 },
    CHEM: { lat: 49.2659, lng: -123.25308 },
    CEME: { lat: 49.26273, lng: -123.24894 },
    EOSM: { lat: 49.26228, lng: -123.25198 },
    ESB: { lat: 49.26274, lng: -123.25224 },
    FNH: { lat: 49.26414, lng: -123.24959 },
    FSC: { lat: 49.26044, lng: -123.24886 },
    FORW: { lat: 49.26176, lng: -123.25179 },
    LASR: { lat: 49.26767, lng: -123.25583 },
    FRDM: { lat: 49.26541, lng: -123.24608 },
    GEOG: { lat: 49.26605, lng: -123.25623 },
    HEBB: { lat: 49.2661, lng: -123.25165 },
    HENN: { lat: 49.26627, lng: -123.25374 },
    ANGU: { lat: 49.26486, lng: -123.25364 },
    DMP: { lat: 49.26125, lng: -123.24807 },
    IONA: { lat: 49.27106, lng: -123.25042 },
    IBLC: { lat: 49.26766, lng: -123.2521 },
    SOWK: { lat: 49.2643, lng: -123.25505 },
    LSK: { lat: 49.26545, lng: -123.25533 },
    LSC: { lat: 49.26236, lng: -123.24494 },
    MCLD: { lat: 49.26176, lng: -123.24935 },
    MCML: { lat: 49.26114, lng: -123.25027 },
    MATH: { lat: 49.266463, lng: -123.255534 },
    MATX: { lat: 49.266089, lng: -123.254816 },
    SCRF: { lat: 49.26398, lng: -123.2531 },
    ORCH: { lat: 49.26048, lng: -123.24944 },
    PHRM: { lat: 49.26229, lng: -123.24342 },
    PCOH: { lat: 49.264, lng: -123.2559 },
    OSBO: { lat: 49.26047, lng: -123.24467 },
    SPPH: { lat: 49.2642, lng: -123.24842 },
    SRC: { lat: 49.2683, lng: -123.24894 },
    UCLL: { lat: 49.26867, lng: -123.25692 },
    MGYM: { lat: 49.2663, lng: -123.2466 },
    WESB: { lat: 49.26517, lng: -123.24937 },
    SWNG: { lat: 49.26293, lng: -123.25431 },
    WOOD: { lat: 49.26478, lng: -123.24673 },
};
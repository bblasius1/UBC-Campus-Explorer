// src/components/Map/MapComponent.tsx
import React, { useCallback, useState } from 'react';
import {APIProvider, Map, AdvancedMarker, AdvancedMarkerAnchorPoint, Pin} from '@vis.gl/react-google-maps';

// Load the API key from the .env file

const containerStyle = {
  width: '100%',
  height: '100vh',
};


const UBC_LAT_LON = {
  lat: 49.2606,  
  lng: -123.2460,
};

const RADIUS_KM = 3;
const DIST_PER_DEGREE_LAT = 111;
const LAT_RADIANS = UBC_LAT_LON.lat * (Math.PI / 180);
const DIST_PER_DEGREE_LONG = 111.32 * Math.cos(LAT_RADIANS);
const LAT_RADIUS = RADIUS_KM / DIST_PER_DEGREE_LAT;
const LONG_RADIUS = RADIUS_KM / DIST_PER_DEGREE_LONG;

interface IBuilding {
  lat: number;
  lng: number;
  name: string;
}

const buildings: IBuilding[] = [
  { lat: 49.26047, lng: -123.24467, name: 'OSBO' },
  { lat: 49.26236, lng: -123.24494, name: 'LSC' },
  { lat: 49.2661, lng: -123.25165, name: 'HEBB' }
];


const mapOptions = {
    center: UBC_LAT_LON,
    zoom: 4, // Adjust zoom level
    // disableDefaultUI: true, 
    // restriction: {
    //     latLngBounds: {
    //         north: UBC_LAT_LON.lat + LAT_RADIUS, 
    //         south: UBC_LAT_LON.lat - LAT_RADIUS,  
    //         east: UBC_LAT_LON.lng + LONG_RADIUS, 
    //         west: UBC_LAT_LON.lng - LONG_RADIUS 
    //     },
    //     strictBounds: true
    // }
};

const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API || '';



  
const MapComponent: React.FC = () => {
  const [map, setMap] = useState<google.maps.Map | null>(null);

  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);

  const onLoad = (mapInstance: google.maps.Map) => {
    setMap(mapInstance);
  };

  const onUnmount = () => {
    setMap(null);
  };

  const onMapClick = useCallback((roomName:string) => {
    console.log(roomName);
    setSelectedRoom(roomName);
  }, []);

  return (
    <APIProvider apiKey={API_KEY}>
        <Map  mapId={'bf51a910020fa25a'} center = {UBC_LAT_LON} zoom= {15} disableDefaultUI >
            {buildings.map((building, index) => (
            <AdvancedMarker
                key={index}
                position={{ lat: building.lat, lng: building.lng }}
                title={building.name} // Add a title to the marker
                onClick={() => onMapClick(building.name)}
                >
                <Pin
                    background={'#0f9d58'}
                    borderColor={'#006425'}
                    glyphColor={'#60d98f'}
                    />
                    {/* <img src={markerImage} width={32} height={32} /> */}
            </AdvancedMarker>
            ))}
        </Map>
    </APIProvider>

  );
};

export default MapComponent;

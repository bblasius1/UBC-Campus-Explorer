// src/pages/HomePage.tsx
import { Container, Box } from '@mui/material';
import { Map, Pin, AdvancedMarker, APIProvider } from '@vis.gl/react-google-maps';
import React, { useCallback, useState } from 'react';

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



const CampusExplorer: React.FC = () => {
    const [selectedRooms, setRooms] = useState<{ [roomName: string]: boolean }>({});

    const onMapClick = useCallback((roomName: string) => {
      setRooms((prevRooms) => ({
        ...prevRooms,
        [roomName]: true,  
      }));
    }, []);

    return (
    <Container maxWidth="xl" sx={{ display: 'flex', height: '100vh' }}>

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

    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '5px', width: "50%"}}>

        <Box sx={{ height: '50%', padding: '10px' }}>
            <h2>Buildings</h2>
            {Object.keys(selectedRooms).map((val, index) => (
                <h3 key={index}>{val}</h3>
            ))}
        </Box>
        <Box sx={{ height: '50%', padding: '10px' }}>
            <h2>Selected Rooms</h2>
            {/* Add your sidebar content here */}
        </Box>
    </Box>
    </Container>
  );
};

export default CampusExplorer;
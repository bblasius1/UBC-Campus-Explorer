// src/pages/HomePage.tsx

import React, { useCallback, useEffect, useState } from 'react';
import {
  Container, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  List, ListItem, ListItemIcon, ListItemText, Alert, AlertTitle, Snackbar, IconButton,
  Grid, Typography
} from '@mui/material';
import { Map, Pin, AdvancedMarker, APIProvider, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { fetchRooms } from '../services/buildingService';
import DeleteIcon from '@mui/icons-material/Delete';
import { IRoom, UBC_LAT_LON, buildings } from '../utils/typesConstants';
import BuildingList from '../components/Sidebar/RoomSidebar';

interface DistanceInfo {
  startRoom: IRoom;
  endRoom: IRoom;
  distanceText: string;
  durationText: string;
}

const CampusExplorer: React.FC = () => {
  const [selectedBuildings, setBuildings] = useState<{ [buildingName: string]: boolean }>({});
  const [startPin, setStartPin] = useState<{ lat: number; lng: number } | null>(null);
  const [endPin, setEndPin] = useState<{ lat: number; lng: number } | null>(null);
  const [isPopupOpen, setPopupOpen] = useState(false);

  const [selectedBuilding, setBuilding] = useState<string>("");
  const [roomsOfSelectedBuilding, setRoomsData] = useState<IRoom[]>([]);
  const [selectedRooms, setSelectedRooms] = useState<IRoom[]>([]);
  const [alertOpen, setAlertOpen] = useState<boolean>(false);
  const [roomDistances, setRoomDistances] = useState<DistanceInfo[]>([]);

  const map = useMap();
  const routesLibrary = useMapsLibrary('routes');

  const [directionsService, setDirectionsService] = useState<google.maps.DirectionsService>();
  const [directionsRenderer, setDirectionsRenderer] = useState<google.maps.DirectionsRenderer>();

  useEffect(() => {
    if (!routesLibrary || !map) return;
    setDirectionsService(new routesLibrary.DirectionsService());
    setDirectionsRenderer(new routesLibrary.DirectionsRenderer({ map }));
  }, [routesLibrary, map]);

  const handleToggle = (room: IRoom) => {
    if (selectedRooms.length >= 5) {
      setAlertOpen(true);
      return;
    }

    setSelectedRooms((prevSelected) =>
      prevSelected.includes(room)
        ? prevSelected.filter((selected) => selected !== room)
        : [...prevSelected, room]
    );
  };

  const deleteRoom = (room: IRoom) => {
    setSelectedRooms((prevSelected) =>
      prevSelected.filter((selected) => selected !== room)
    );
  };

  const handleOpenPopup = () => setPopupOpen(true);
  const handleClosePopup = () => setPopupOpen(false);
  const handleCloseAlert = () => setAlertOpen(false);

  const onMapClick = useCallback((buildingName: string, building: { lat: number; lng: number }) => {

    setBuilding(buildingName);
  }, []);

  useEffect(() => {
    if (!selectedBuilding) return;

    const fetchData = async () => {
      try {
        const response = await fetchRooms(selectedBuilding);
        setRoomsData(response.result);
        handleOpenPopup();
      } catch (err: any) {
        console.error(err.message);
      }
    };

    fetchData();
  }, [selectedBuilding]);

  useEffect(() => {
    if (!routesLibrary || !map || !directionsService) return;
    

    const fetchRoomDistances = async () => {
      const distances: DistanceInfo[] = [];
      // Iterate over pairs of selected rooms
      for (let i = 0; i < selectedRooms.length; i++) {
        for (let j = i + 1; j < selectedRooms.length; j++) {
          const origin = selectedRooms[i];
          const destination = selectedRooms[j];

          try {
            console.log(origin);
            const response = await directionsService.route({
              origin: { lat: Number(origin.rooms_lat), lng: Number(origin.rooms_lon) },
              destination: { lat: Number(destination.rooms_lat), lng: Number(destination.rooms_lon) },
              travelMode: google.maps.TravelMode.WALKING,
            });

            if (response.routes[0] && response.routes[0].legs[0]) {
              const leg = response.routes[0].legs[0];
              distances.push({
                startRoom: origin,
                endRoom: destination,
                distanceText: leg.distance?.text || '',
                durationText: leg.duration?.text || ''
              });
            }
          } catch (error) {
            console.error("Error fetching directions:", error);
          }
        }
      }

      console.log(distances);
      setRoomDistances(distances);
    };

    if (selectedRooms.length > 1) {
      fetchRoomDistances();
    }
  }, [selectedRooms, routesLibrary, map]);

  return (
    <Container maxWidth="xl" sx={{ display: 'flex', height: '100vh' }}>
        <Map mapId={'bf51a910020fa25a'} center={UBC_LAT_LON} zoom={15} disableDefaultUI>
          {Object.keys(buildings).map((buildingName, index) => (
            <AdvancedMarker
              key={index}
              position={buildings[buildingName]}
              title={buildingName}
              onClick={() => onMapClick(buildingName, buildings[buildingName])}
            >
            <Pin
              background={
                selectedRooms.some((room: IRoom) => room.rooms_shortname === buildingName)
                  ? '#0f9d58'  // green
                  : '#ff0000'  // red
              }
            />   </AdvancedMarker>
          ))}
        </Map>
      <Dialog open={isPopupOpen} onClose={handleClosePopup}>
        <DialogTitle>Select Rooms</DialogTitle>
        <DialogContent>
          <List>
            {roomsOfSelectedBuilding.map((room, idx) => (
              <ListItem key={idx} onClick={() => handleToggle(room)}>
                <ListItemIcon>
                  <Checkbox edge="start" checked={selectedRooms.includes(room)} tabIndex={-1} disableRipple />
                </ListItemIcon>
                <ListItemText primary={room.rooms_name}/>
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClosePopup} color="primary">Close</Button>
        </DialogActions>
      </Dialog>
      <Box sx={{ display: 'flex', flexDirection: 'column', padding: '5px', width: '100%' }}>
        <BuildingList buildings={buildings} onMapClick={onMapClick} />
        <Box sx={{
          maxHeight: '300px', // Set a max height to bound the box
          overflowY: 'auto',  // Enables vertical scrolling if content overflows
          border: '1px solid #ddd', // Optional: Add border to define the box area
        }}>
          <Typography variant="h5" sx={{ marginBottom: '10px' }}>Selected Rooms</Typography>
          {selectedRooms.map((room, index) => (
            <Grid container spacing={2} key={index} sx={{ marginBottom: '10px' }}>
              <Grid item xs={3}><Typography variant="body1">Room: {room.rooms_shortname}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body1">Fullname: {room.rooms_name}</Typography></Grid>
              <Grid item xs={3}><Typography variant="body1">Seats: {room.rooms_seats}</Typography></Grid>

              {/* Display distances between rooms */}
              <Grid item xs={12}>
                {roomDistances.filter((d) => d.startRoom === room || d.endRoom === room).map((distanceInfo, i) => (
                  <Typography key={i} variant="body2" color="textSecondary">
                    Distance to {distanceInfo.startRoom === room ? distanceInfo.endRoom.rooms_shortname : distanceInfo.startRoom.rooms_shortname}:
                    {` ${distanceInfo.distanceText} (${distanceInfo.durationText})`}
                  </Typography>
                ))}
              </Grid>
              <Grid item xs={1}>
                <IconButton onClick={() => deleteRoom(room)} aria-label="delete">
                  <DeleteIcon />
                </IconButton>
              </Grid>
            </Grid>
          ))}
        </Box>
      </Box>
      <Snackbar open={alertOpen} autoHideDuration={3000} onClose={handleCloseAlert}>
        <Alert onClose={handleCloseAlert} severity="error" sx={{ width: '100%' }}>
          <AlertTitle>Error</AlertTitle>
          You can only select up to 5 rooms.
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default CampusExplorer;
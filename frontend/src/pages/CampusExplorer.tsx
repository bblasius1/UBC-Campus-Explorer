import React, { useCallback, useEffect, useState } from 'react';
import {
  Container, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  List, ListItem, ListItemIcon, ListItemText, Alert, AlertTitle, Snackbar, IconButton,
  Grid, Typography,
  AccordionSummary,
  AccordionDetails,
  Accordion
} from '@mui/material';
import { Map, AdvancedMarker, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { fetchRooms } from '../services/buildingService';
import DeleteIcon from '@mui/icons-material/Delete';
import { DistanceInfo, IRoom, UBC_LAT_LON, buildings } from '../utils/typesConstants';
import SearchBar from '../components/Sidebar/Searchbar';
import BuildingList from '../components/BuildingList/BuildingList';

import { calculateTravelDistanceTime, tspBruteForce } from '../utils/tspSort';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SelectedPin from '@mui/icons-material/FmdGood';

// Chatgpt generated code has been used partially for UI html and strcuture, along with styling. 

const CampusExplorer: React.FC = () => {
  const [isPopupOpen, setPopupOpen] = useState(false);
  const [selectedBuilding, setBuilding] = useState<string>("");
  const [roomsOfSelectedBuilding, setRoomsData] = useState<IRoom[]>([]);
  const [selectedRooms, setSelectedRooms] = useState<IRoom[]>([]);
  const [alertOpen, setAlertOpen] = useState<boolean>(false);
  const [roomDistances, setRoomDistances] = useState<{[id: string]:DistanceInfo}>({});

  const map = useMap();
  const routesLibrary = useMapsLibrary('routes');

  const [directionsService, setDirectionsService] = useState<google.maps.DirectionsService>();
  const [directionsRenderer, setDirectionsRenderer] = useState<google.maps.DirectionsRenderer>();

  const [minDistance, setMinDistance] = useState<number | null>(null);
  const [minTravelTime, setMinTravelTime] = useState<number | null>(null);

  const [showHover, setShowHover] = useState<string>('');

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

  const sortSelectedRooms = () => {
      let shortestPathInfo = tspBruteForce(selectedRooms, roomDistances);
      setSelectedRooms(shortestPathInfo.path);
      setMinTravelTime(shortestPathInfo.travelTime);
      setMinDistance(shortestPathInfo.distance);
  }
  useEffect(() => {
    if (Object.keys(roomDistances).length === 0) {
      return;
    }
    const shortestPathInfo = calculateTravelDistanceTime(selectedRooms, roomDistances);
    setMinTravelTime(shortestPathInfo.travelTime);
    setMinDistance(shortestPathInfo.distance);
  }, [roomDistances, selectedRooms]);

  useEffect(() => {
    renderPath(selectedRooms);
  }, [roomDistances, selectedRooms]);

  const renderPath = async (selectedRooms: IRoom[]) => {
    if (!directionsRenderer || !directionsService) {
      console.error(
        "directions renderer not initialized"
      );
      return;
    }
    if (selectedRooms.length === 1) return;

    const waypoints = selectedRooms.slice(1, selectedRooms.length - 1).map(room => ({
      location: new google.maps.LatLng(Number(room.rooms_lat), Number(room.rooms_lon)),
      stopover: true,
    }));
    try {
      const response = await directionsService.route({
        origin: { 
          lat: Number(selectedRooms[0].rooms_lat), 
          lng: Number(selectedRooms[0].rooms_lon) 
        },
        destination: { 
          lat: Number(selectedRooms[selectedRooms.length - 1].rooms_lat), 
          lng: Number(selectedRooms[selectedRooms.length - 1].rooms_lon) 
        },
        travelMode: google.maps.TravelMode.WALKING,
        waypoints: (waypoints.length !== 0 || waypoints === undefined) ? waypoints : []
      });
      if (response.routes[0]) {
        directionsRenderer.setDirections(response); 
        const leg = response.routes[0].legs[0];
        setMinDistance(Number(leg.distance?.text.split(' ')[0] || '0'))
        setMinTravelTime(Number(leg.duration?.text.split(' ')[0] || '0'));
      }
    } catch (error) {
      console.error("Error fetching directions:", error);
    }
  };

  useEffect(() => {
    if (!routesLibrary || !map || !directionsService || !directionsRenderer) return;

    const fetchRoomDistances = async () => {
      const distances  = roomDistances;
      for (let i = 0; i < selectedRooms.length; i++) {
        for (let j = i + 1; j < selectedRooms.length; j++) {
          const origin = selectedRooms[i];
          const destination = selectedRooms[j];
          try {
            const response = await directionsService.route({
              origin: { lat: Number(origin.rooms_lat), lng: Number(origin.rooms_lon) },
              destination: { lat: Number(destination.rooms_lat), lng: Number(destination.rooms_lon) },
              travelMode: google.maps.TravelMode.WALKING,
            });

            // just get first route purposed by maps api
            if (response.routes[0] && response.routes[0].legs[0]) {
              const leg : google.maps.DirectionsLeg = response.routes[0].legs[0];
              const id = origin.rooms_shortname + "-" + destination.rooms_shortname;
              const distanceInfo: DistanceInfo = {
                id: id,
                startRoom: origin,
                endRoom: destination,
                distanceText: leg.distance?.text || '',
                durationText: leg.duration?.text || '',
                distanceNumber: Number(leg.distance?.value),
                durationNumber: Number(leg.duration?.value),
                response : response,
              };

              distances[id] = distanceInfo;
            }

          } catch (error) {
            console.error("Error fetching directions:", error);
          }
        }
      }
      console.log("Updated distance matrix: ", distances);
      setRoomDistances(distances);
    };
    if (selectedRooms.length > 1) {
      fetchRoomDistances();
    }
  }, [selectedRooms, routesLibrary, map]);

  return (
    <Container maxWidth={false} sx={{ display: 'flex', lheight: '100vh'}}>
      <Container maxWidth="xl" sx={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <Typography variant="h3" sx={{ margin: '10px' }} align='left'>Campus Explorer</Typography>
        <Box sx={{ position: 'relative', height: '100vh' }}>
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, padding: '5px', backgroundColor: 'white' }}>
            <SearchBar handleToggle={handleToggle} />
          </Box>
            <Map  mapId={'bf51a910020fa25a'}
                  defaultCenter={UBC_LAT_LON}
                  defaultZoom={15.5}
                  style={{ width: '100%', height: '90%' }}
                  disableDefaultUI>
            {Object.keys(buildings).map((buildingName, index) => {
              const isSelected = selectedRooms.some((room) => room.rooms_shortname === buildingName);
              return (
                <AdvancedMarker
                  key={index}
                  position={buildings[buildingName]}
                  title={buildingName}
                  onClick={() => onMapClick(buildingName, buildings[buildingName])}
                  onMouseEnter={()=> setShowHover(buildingName)}
                  onMouseLeave={()=> setShowHover('')}
                >
                  {(showHover === buildingName || isSelected) ?
                    <Box
                      sx={{
                        backgroundColor: 'white',
                        padding: '2px 5px',
                        borderRadius: '4px',
                        boxShadow: 1,
                        fontWeight: 'bold',
                        color: 'black',
                      }}
                    > 
                    <Typography variant="body2">{buildingName}</Typography>
                    </Box>
                    : <></>}
                  <SelectedPin
                  sx={{
                    color: '#0f9d58',
                    fill:  isSelected? '#0f9d58' : 'grey', 
                  }}
                  /> 
                </AdvancedMarker>
              );
            })}
            </Map>
        </Box>
      </Container>
        <Box sx={{ display: 'flex', flexDirection: 'column', padding: '5px', width: '100%' }}>
        
          
          <BuildingList buildings={buildings} onMapClick={onMapClick}/>
          <Box sx={{ display: 'flex', flexDirection: 'row', 
            alignItems: 'center', padding: '10px', width: '100%', 
            justifyContent: 'space-between', 
          }}>
            <Typography variant="h5" sx={{ marginBottom: '10px' }}>Selected Rooms</Typography>
            <Button
              onClick={() => sortSelectedRooms()}
              variant="outlined"
              sx={{
                border: '1px solid #ddd', 
                borderRadius: '5px'
              }}
            >
              Sort by Shortest Travel
            </Button>
          </Box>
          {minDistance || minTravelTime ? 
            <Box sx={{ display: 'flex', flexDirection: 'row', 
              alignItems: 'center', padding: '10px', width: '100%', 
              justifyContent: 'space-between', 
            }}>
              <Typography variant="subtitle1" sx={{ marginBottom: '10px' }}>Travel Time: {minTravelTime === Infinity ? 0 : minTravelTime} mins</Typography> :
              <Typography variant="subtitle1" sx={{ marginBottom: '10px' }}>Distance: {minDistance} km</Typography> :
            </Box> :
            <></>
          }
          <Box sx={{
            minHeight: '400px',
            maxHeight: '400px',
            overflowY: 'auto',  
            border: '1px solid #ddd', 
            padding: '10px'
          }}>
            {selectedRooms.map((room, index) => (
              <Grid container spacing={2} key={room.rooms_shortname} sx={{ marginBottom: '10px', alignItems: 'center' }}>
                    <Grid item xs={10} container alignItems="center" spacing={2}>
                      <Grid item xs={4}>
                        <Typography variant="body1" noWrap>
                          Room: {room.rooms_shortname}
                        </Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body1" noWrap>
                          Fullname: {room.rooms_name}
                        </Typography>
                      </Grid>
                      <Grid item xs={6}>
                        <Typography variant="body1" noWrap>
                          Number: {room.rooms_number}
                        </Typography>
                      </Grid>
                      <Grid item xs={2}>
                        <Typography variant="body1" noWrap>
                          Seats: {room.rooms_seats}
                        </Typography>
                      </Grid>
                    </Grid>
                    <Grid item xs={2}>
                      <IconButton onClick={() => deleteRoom(room)} aria-label="delete">
                        <DeleteIcon />
                      </IconButton>
                    </Grid>
                    <Grid item xs={12}>
                      <Accordion>
                        <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="distance-content" id="distance-header">
                          <Typography variant="body2" color="textSecondary">
                            Distances and Travel Time to Other Rooms
                          </Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                          {Object.values(roomDistances)
                            .filter((d) => d.startRoom === room || d.endRoom === room)
                            .map((distanceInfo, i) => (
                              <Typography key={i} variant="body2" color="textSecondary">
                                Distance to{' '}
                                {distanceInfo.startRoom === room
                                  ? distanceInfo.endRoom.rooms_shortname
                                  : distanceInfo.startRoom.rooms_shortname}
                                : {distanceInfo.distanceText} ({distanceInfo.durationText})
                              </Typography>
                            ))}
                        </AccordionDetails>
                      </Accordion>
                    </Grid>
                </Grid>
            ))}
          </Box>
        </Box>

        <Snackbar open={alertOpen} onClose={handleCloseAlert}>
          <Alert onClose={handleCloseAlert} severity="error" sx={{ width: '100%' }}>
            <AlertTitle>Error</AlertTitle>
            You can only select up to 5 rooms
          </Alert>
        </Snackbar>
        <Dialog open={isPopupOpen} onClose={handleClosePopup} >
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
    </Container>

  );
};

export default CampusExplorer;
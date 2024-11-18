import { Box, TextField, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { IBuilding, IRoom } from "../../utils/typesConstants";
import { fetchRoomWithName } from "../../services/buildingService";


// Chatgpt generated code has been used partially for UI buttons and styling of UI components

const BuildingList = ({ buildings, onMapClick, handleToggle}: { buildings: IBuilding, onMapClick: Function , handleToggle : Function}) => {
  const [searchText, setSearchText] = useState('');
  const [filteredRooms, setFilteredRooms] = useState<IRoom[]>([]);

  useEffect(() => {
    const fetchRoomwithId = async (roomName : string) => {
      const response = await fetchRoomWithName(roomName + "*");
      setFilteredRooms(response.result);
    }
    fetchRoomwithId(searchText);
  }, [searchText]);

  return (
    <Box sx={{ padding: '20px' }}>
      <Typography variant="h5" sx={{ marginBottom: '10px' }} align='left'>
        Search Room
      </Typography>
      <TextField
        label="Search by Room Number"
        variant="outlined"
        fullWidth
        sx={{ marginBottom: '10px' }}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)} 
      />
      <Box sx={{
            minHeight: '300px',
            maxHeight: '300px',
            overflowY: 'auto',  
            border: '1px solid #ddd', 
            padding: '10px'
          }}>
        
        {filteredRooms.length === 0 ? (
          <Typography variant="body1" sx={{ padding: '10px', textAlign: 'center' }}>
            No Rooms Found
          </Typography>
        ) : (
          filteredRooms.map((room, index) => (
            <Typography
              key={index}
              variant="h6"
              sx={{
                cursor: 'pointer',
                padding: '5px',    
                '&:hover': {
                  backgroundColor: '#f0f0f0', 
                },
              }}
              onClick={() => handleToggle(room)} 
            >
              {room.rooms_name}
            </Typography>
          ))
          )}
      </Box>
    </Box>
  );
};

export default BuildingList;



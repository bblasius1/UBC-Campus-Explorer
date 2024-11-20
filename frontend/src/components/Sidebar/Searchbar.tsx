import { Box, TextField, Typography, List, ListItem, ListItemText } from "@mui/material";
import { useEffect, useState } from "react";
import { IBuilding, IRoom } from "../../utils/typesConstants";
import { fetchRoomWithName } from "../../services/buildingService";

// ChatGPT generated code has been used partially for UI buttons and styling of UI components

const SearchBar = ({ handleToggle }: { handleToggle: Function }) => {
  const [searchText, setSearchText] = useState('');
  const [filteredRooms, setFilteredRooms] = useState<IRoom[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const fetchRoomWithId = async (roomName: string) => {
      if (roomName) {
        const response = await fetchRoomWithName(roomName + "*");
        setFilteredRooms(response.result);
        setExpanded(true); 
      } else {
        setFilteredRooms([]);
        setExpanded(false);
      }
    };
    fetchRoomWithId(searchText);
  }, [searchText]);

  const onSelect = (room: IRoom) => {
    setExpanded(false);
    handleToggle(room)
  }
  
  return (
    <Box sx={{ padding: '20px' }}>
      <TextField
        label="Search by Room Name"
        variant="outlined"
        fullWidth
        sx={{ marginBottom: '10px' }}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
      />
      
      {expanded && (
        <Box sx={{
          maxHeight: '300px',
          overflowY: 'auto',
          border: '1px solid #ddd',
          marginTop: '10px',
          borderRadius: '4px',
          backgroundColor: 'white',
        }}>
          {filteredRooms.length === 0 ? (
            <Typography variant="body1" sx={{ padding: '10px', textAlign: 'center' }}>
              No Rooms Found
            </Typography>
          ) : (
            <List sx={{ padding: 0 }}>
              {filteredRooms.map((room, index) => (
                <ListItem
                  key={index}
                  sx={{
                    cursor: 'pointer',
                    padding: '10px',
                    '&:hover': {
                      backgroundColor: '#f0f0f0',
                    },
                  }}
                  onClick={() => onSelect(room)}
                >
                  <ListItemText primary={room.rooms_name} />
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      )}
    </Box>
  );
};

export default SearchBar;
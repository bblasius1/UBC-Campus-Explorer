import { Box, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { IBuilding } from "../../utils/typesConstants";


const BuildingList = ({ buildings, onMapClick }: { buildings: IBuilding, onMapClick: Function }) => {
  const [searchText, setSearchText] = useState('');
  const filteredBuildings = Object.keys(buildings).filter((buildingName) =>
    buildingName.toLowerCase().includes(searchText.toLowerCase())
  );

  return (
    <Box sx={{ padding: '10px' }}>
      <TextField
        label="Search Buildings"
        variant="outlined"
        fullWidth
        sx={{ marginBottom: '10px' }}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)} 
      />
      
      <Typography variant="h5" sx={{ marginBottom: '10px' }}>
        Buildings
      </Typography>

      <Box
        sx={{
          maxHeight: '300px',
          overflowY: 'auto',  
          border: '1px solid #ddd',
        }}
      >
        {filteredBuildings.length === 0 ? (
          <Typography variant="body1" sx={{ padding: '10px', textAlign: 'center' }}>
            No buildings found
          </Typography>
        ) : (
          filteredBuildings.map((buildingName, index) => (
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
              onClick={() => onMapClick(buildingName, buildings[buildingName])} 
            >
              {buildingName}
            </Typography>
          ))
        )}
      </Box>
    </Box>
  );
};

export default BuildingList;



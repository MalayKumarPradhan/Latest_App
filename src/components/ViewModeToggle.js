import React from 'react';
import { Button } from 'react-native-paper';

export default function ViewModeToggle({ mode, onToggle }) {
  const isTable = mode === 'table';
  return (
    <Button
      mode="contained-tonal"
      compact
      icon={isTable ? 'view-list' : 'table'}
      onPress={onToggle}
      accessibilityLabel={`Switch to ${isTable ? 'list' : 'table'} view`}
    >
      {isTable ? 'List view' : 'Table view'}
    </Button>
  );
}

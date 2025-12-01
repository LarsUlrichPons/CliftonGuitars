import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { TextInput, View, TouchableOpacity } from "react-native"; // 1. Import TouchableOpacity

interface SearchBarProps {
  placeholder?: string;
  value?: string;
  onChangeText?: (text: string) => void;
}

const SearchBar = ({ 
  placeholder = "Search guitars...", 
  value, 
  onChangeText 
}: SearchBarProps) => {

  return (
    <View className="mt-5 bg-white flex-row items-center rounded-full px-4 py-2 shadow">
      <Ionicons name="search" size={20} color="#9ca3af" />
      
      <TextInput
        className="flex-1 ml-2 text-gray-800"
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
      />

      {/* 2. Logic: Only show 'X' if 'value' exists and is not empty */}
      {value && value.length > 0 && (
        <TouchableOpacity 
          onPress={() => onChangeText && onChangeText("")} // 3. Clear the text
          className="ml-2"
        >
          <Ionicons name="close-circle" size={20} color="#9ca3af" />
        </TouchableOpacity>
      )}
    </View>
  );
};

export default SearchBar;
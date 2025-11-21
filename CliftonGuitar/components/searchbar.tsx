import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { TextInput, View } from "react-native";

// 1. Define the types so TypeScript knows what props to expect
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
        
        // 2. Pass the props down to the input
        value={value}
        onChangeText={onChangeText}
        
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
};

export default SearchBar;
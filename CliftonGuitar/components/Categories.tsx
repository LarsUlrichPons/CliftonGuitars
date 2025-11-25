// components/FeaturedProductScroll.tsx

import { Image, ScrollView, Text, TouchableOpacity, View } from "react-native";


// Define a simple type for the product data
interface Product {
  id: number;
  name: string;
  bgColor: string; 
  source: any; 
}

interface CategoriesProps {
  // A simple handler for when a featured product is pressed
  onCategoryPress: (pcategory: string) => void;
}

export default function FeaturedProductScroll({ onCategoryPress }: CategoriesProps) {
 
  const featuredProducts: Product[] = [

    { 
      id: 101, 
      name: "All", 
      bgColor: "bg-teal-300",
      source: require('../assets/images/catalogs/all.png'), // REPLACE with your image path
    },
    { 
      id: 102, 
      name: "Acoustic Guitar", 
      bgColor: "bg-red-700",
      source: require('../assets/images/catalogs/acoustic_guitar.png'), // REPLACE with your image path
    },
    { 
     id: 104, 
      name: "Electric Guitar", 
      bgColor: "bg-yellow-700",
      source: require('../assets/images/catalogs/electric_guitar.png'), // REPLACE with your image path
      
    },
    { 
      id: 105, 
      name: "Bass Guitar", 
      bgColor: "bg-yellow-700",
      source: require('../assets/images/catalogs/bass_guitar.png'), // REPLACE with your image path
    },
    { 
      id: 106, 
      name: "Ukulele", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/ukulele.png'), // REPLACE with your image path
    },
    { 
      id: 107, 
      name: "Drums", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/drums.png'), // REPLACE with your image path
    },
    {
       id: 108, 
      name: "Percussion", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Percussion.png'), // REPLACE with your image path
    },
    {
       id: 109, 
      name: "Piano", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/piano.png'), // REPLACE with your image path
    },
    {
       id: 110, 
      name: "Keyboard", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/keyboard.png'), // REPLACE with your image path
    },
    {
       id: 111, 
      name: "Synthesizers", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Synthesizers.png'), // REPLACE with your image path
    },
    {
       id: 112, 
      name: "Violin", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Violin.png'), // REPLACE with your image path
    },
     {
       id: 113, 
      name: "Cello", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Cello.png'), // REPLACE with your image path
    },
     {
       id: 114, 
      name: "Trumpet", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Trumpet.png'), // REPLACE with your image path
    },
     {
       id: 115, 
      name: "Saxophone", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Saxophone.png'), // REPLACE with your image path
    },
     {
       id: 116, 
      name: "Flute", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/Flute.png'), // REPLACE with your image path
    },
     {
       id: 117, 
      name: "Amplifiers", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/amps.png'), // REPLACE with your image path
    },
     {
       id: 118, 
      name: "Microphone", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/mic.png'), // REPLACE with your image path
    },
     {
       id: 119, 
      name: "Studio Gear", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/studioGear.png'), // REPLACE with your image path
    },
     {
       id: 120, 
      name: "Accessories", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/accessories.png'), // REPLACE with your image path
    },
     {
       id: 121, 
      name: "Other", 
      bgColor: "bg-gray-200",
      source: require('../assets/images/catalogs/others.png'), // REPLACE with your image path
    },
  ];

  return (
    <View className="mt-4">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ 
          paddingHorizontal: 20, 
          gap: 16,
        }}
      >
        {featuredProducts.map((product) => (
          <TouchableOpacity
            key={product.id}
            // IMPORTANT: You were passing the component name, change to product.name
            onPress={() => onCategoryPress(product.name)} 
            className={`w-40 h-56 rounded-2xl overflow-hidden ${product.bgColor} shadow-lg relative`}
            activeOpacity={0.8}
          >
            {/* *** Actual Image Component *** */}
            <Image
              source={product.source}
              // flex-1 makes the image fill the entire TouchableOpacity
              className="flex-1 w-full h-full resize-contain" 
              // resizeMode: 'contain' ensures the full image is visible, 
            
            />
            
            {/* Product Name overlay (Absolute positioning for the bottom) */}
            <View className="absolute bottom-0 left-0 right-0 p-2">
              <Text className="text-xl font-semibold text-white text-center">
                {product.name}
              </Text>
            </View>
            
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
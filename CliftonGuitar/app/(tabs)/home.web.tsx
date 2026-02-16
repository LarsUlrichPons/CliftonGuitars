import { Feather, FontAwesome5, MaterialIcons } from "@expo/vector-icons"; // Ensure expo-vector-icons is installed
import { StatusBar } from "expo-status-bar";
import {
  Dimensions,
  Image,
  SafeAreaView,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { height, width } = Dimensions.get("window");

// --- Components ---

// 1. Navigation Bar (Overlay)
const Navbar = () => (
  <View className="absolute top-0 left-0 right-0 z-50 flex-row justify-between items-center px-6 py-6 bg-transparent">
    <View className="flex-row items-center space-x-2">
      <View className="w-8 h-8 rounded-full border-2 border-yellow-500 items-center justify-center">
        <Text className="text-yellow-500 font-bold text-xs">G</Text>
      </View>
    </View>

    <View className="flex-row items-center space-x-6">
      <Feather name="search" size={20} color="white" />
      <Feather name="shopping-bag" size={20} color="white" />
      <Feather name="user" size={20} color="white" />
    </View>
  </View>
);

// 2. Hero Section
const HeroSection = () => (
  <View className="h-screen w-full relative snap-start justify-center">
    <Image
      source={{
        uri: "/assets/images/bg_web/Gemini_Generated_Image_isyk08isyk08isyk.png",
      }}
      className="absolute w-full h-full object-cover"
      resizeMode="cover"
    />
    <View className="absolute inset-0 bg-black/30" />

    <View className="px-8 mt-20">
      <Text className="text-white text-5xl font-bold w-3/4 shadow-lg mb-2">
        Gorgeous Music Takes Over
      </Text>
      <Text className="text-gray-200 text-lg mb-6">
        featured products - new arrival
      </Text>

      <TouchableOpacity className="bg-orange-500 py-3 px-8 rounded-full self-start shadow-md active:bg-orange-600">
        <Text className="text-white font-bold tracking-widest text-sm">
          SHOP
        </Text>
      </TouchableOpacity>
    </View>

    {/* Carousel Indicators */}
    <View className="absolute bottom-10 left-0 right-0 flex-row justify-center space-x-2">
      <View className="w-8 h-1 bg-orange-500 rounded-full" />
      <View className="w-8 h-1 bg-gray-500 rounded-full" />
      <View className="w-8 h-1 bg-gray-500 rounded-full" />
    </View>
  </View>
);

// 3. New Arrivals Section
const NewArrivals = () => (
  <View className="h-screen w-full bg-neutral-900 snap-start pt-24 px-6 relative">
    <Text className="text-white text-2xl font-bold mb-8 uppercase tracking-widest text-center">
      New Arrivals
    </Text>

    <View className="flex-1 flex-row space-x-4 pb-20">
      {/* Card 1 */}
      <View className="flex-1 bg-neutral-800 rounded-xl overflow-hidden relative">
        <Image
          source={{
            uri: "/assets/images/bg_web/Gemini_Generated_Image_isyk08isyk08isyk.png",
          }}
          className="absolute w-full h-full opacity-60"
          resizeMode="cover"
        />
        <View className="absolute bottom-6 left-6 right-6">
          <Text className="text-white text-lg font-bold mb-1">
            Fender Strat
          </Text>
          <Text className="text-gray-400 text-xs mb-4">
            Professional Series
          </Text>
          <TouchableOpacity className="bg-orange-500 py-2 px-4 rounded shadow-md self-start">
            <Text className="text-white text-xs font-bold">BUY NOW</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Card 2 */}
      <View className="flex-1 bg-neutral-800 rounded-xl overflow-hidden relative">
        <Image
          source={require("/assets/images/catalogs/31794.jpg")}
          className="absolute w-full h-full opacity-60"
          resizeMode="cover"
        />
        <View className="absolute bottom-6 left-6 right-6">
          <Text className="text-white text-lg font-bold mb-1">
            Gibson Les Paul
          </Text>
          <Text className="text-gray-400 text-xs mb-4">Standard 60s</Text>
          <TouchableOpacity className="bg-orange-500 py-2 px-4 rounded shadow-md self-start">
            <Text className="text-white text-xs font-bold">BUY NOW</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>

    <TouchableOpacity className="absolute bottom-8 right-8 bg-orange-500 p-3 rounded-full">
      <MaterialIcons name="chat" size={24} color="white" />
    </TouchableOpacity>
  </View>
);

// 4. Categories Section
const Categories = () => (
  <View className="h-screen w-full bg-neutral-900 snap-start pt-24 justify-center">
    <Text className="text-white text-xs font-bold mb-2 uppercase tracking-widest text-center text-gray-400 border-b border-gray-600 pb-2 mx-auto w-1/2">
      Explore Our Products
    </Text>

    <View className="flex-row justify-center items-center space-x-4 mt-8 px-4 h-2/3">
      {/* Scroll Left Button */}
      <TouchableOpacity className="bg-white/10 p-2 rounded-full">
        <Feather name="chevron-left" size={24} color="white" />
      </TouchableOpacity>

      {/* Category Cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-1"
      >
        <View className="flex-row space-x-4 px-2">
          {[
            {
              name: "Acoustic",
              img: "https://images.unsplash.com/photo-1541689592655-f5f52825a3b8?q=80&w=600&auto=format&fit=crop",
              color: "bg-orange-100",
            },
            {
              name: "Electric Red",
              img: "https://images.unsplash.com/photo-1516924962500-2b4b3b99ea02?q=80&w=600&auto=format&fit=crop",
              color: "bg-red-900",
            },
            {
              name: "Mint Strat",
              img: "https://images.unsplash.com/photo-1550291652-6ea9114a47b1?q=80&w=600&auto=format&fit=crop",
              color: "bg-teal-900",
            },
          ].map((item, index) => (
            <View
              key={index}
              className={`w-64 h-96 ${item.color} rounded-lg overflow-hidden relative items-center justify-center`}
            >
              <Image
                source={{ uri: item.img }}
                className="w-full h-full absolute opacity-80"
                resizeMode="cover"
              />
              <View className="bg-black/40 absolute inset-0" />
              <Image
                source={{ uri: item.img }}
                className="w-32 h-80 z-10 shadow-2xl"
                style={{ transform: [{ rotate: "15deg" }] }}
                resizeMode="contain"
              />
              <View className="absolute bottom-8 border-b-2 border-orange-500 pb-1">
                <Text className="text-white font-bold uppercase tracking-widest text-sm">
                  {item.name}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Scroll Right Button */}
      <TouchableOpacity className="bg-white/10 p-2 rounded-full">
        <Feather name="chevron-right" size={24} color="white" />
      </TouchableOpacity>
    </View>
  </View>
);

// 5. Featured Video Section
const FeaturedVideo = () => (
  <View className="h-screen w-full bg-neutral-900 snap-start pt-24 px-6">
    <Text className="text-white text-lg font-light mb-8 uppercase tracking-[0.3em] text-center border-b border-gray-700 pb-4 inline-block">
      Featured Videos
    </Text>

    <View className="flex-row space-x-4 h-2/3">
      {/* Video Thumb 1 */}
      <View className="flex-1 bg-black rounded-lg overflow-hidden relative justify-center items-center group">
        <Image
          source={{
            uri: "https://images.unsplash.com/photo-1525201548942-d8732f6617a0?q=80&w=800&auto=format&fit=crop",
          }}
          className="absolute w-full h-full opacity-70"
          resizeMode="cover"
        />
        <View className="bg-black/40 absolute inset-0" />
        <View className="bg-white/20 p-4 rounded-full border border-white/50 backdrop-blur-sm">
          <FontAwesome5
            name="play"
            size={24}
            color="white"
            style={{ marginLeft: 4 }}
          />
        </View>
        <Text className="absolute bottom-4 left-4 text-white font-bold text-lg w-2/3">
          PUSH-PULL SINGLE COILS
        </Text>
      </View>

      {/* Video Thumb 2 */}
      <View className="flex-1 bg-black rounded-lg overflow-hidden relative justify-center items-center">
        <Image
          source={{
            uri: "https://images.unsplash.com/photo-1460039230329-eb070fc6c77c?q=80&w=800&auto=format&fit=crop",
          }}
          className="absolute w-full h-full opacity-70"
          resizeMode="cover"
        />
        <View className="bg-black/40 absolute inset-0" />
        <View className="bg-white/20 p-4 rounded-full border border-white/50 backdrop-blur-sm">
          <FontAwesome5
            name="play"
            size={24}
            color="white"
            style={{ marginLeft: 4 }}
          />
        </View>
        <Text className="absolute bottom-4 left-4 text-white font-bold text-lg w-2/3">
          OFFSET ERA BEGINS
        </Text>
      </View>
    </View>
  </View>
);

// 6. About Us Section
const AboutUs = () => (
  <View className="h-screen w-full bg-neutral-900 snap-start pt-24 px-8 pb-10 flex-row">
    {/* Left Content */}
    <View className="flex-1 justify-center pr-10">
      <View className="border-l-4 border-orange-500 pl-6 mb-6">
        <Text className="text-white text-3xl font-bold uppercase tracking-widest mb-2">
          About Us
        </Text>
      </View>
      <Text className="text-gray-400 leading-relaxed mb-6 text-justify">
        We are passionate musicians bringing you the finest instruments from
        around the globe. From vintage classics to modern masterpieces, our
        curated collection is designed for tone seekers. Lorem ipsum dolor sit
        amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut
        labore.
      </Text>
      <Text className="text-gray-500 text-xs mt-4 italic">
        Est. 2024 - Metro Manila
      </Text>
    </View>

    {/* Right Image */}
    <View className="flex-1 relative rounded-2xl overflow-hidden mb-20">
      <Image
        source={{
          uri: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=800&auto=format&fit=crop",
        }}
        className="w-full h-full"
        resizeMode="cover"
      />
      <View className="absolute bottom-0 w-full bg-black/80 p-4 flex-row justify-between items-center">
        <Text className="text-white font-serif italic text-lg">GuitarGuys</Text>
        <View className="flex-row space-x-4">
          <Feather name="instagram" size={18} color="white" />
          <Feather name="facebook" size={18} color="white" />
          <Feather name="youtube" size={18} color="white" />
        </View>
      </View>
    </View>
  </View>
);

// --- Main App Component ---

export default function App() {
  return (
    <SafeAreaView className="flex-1 bg-neutral-900">
      <StatusBar style="light" />
      <Navbar />

      {/* For Web: We use 'h-screen' and 'overflow-y-scroll' with 'snap-y snap-mandatory'.
        For Native: ScrollView's 'pagingEnabled' achieves a similar result.
      */}
      <View className="h-screen w-full overflow-y-scroll snap-y snap-mandatory scroll-smooth">
        <HeroSection />
        <NewArrivals />
        <Categories />
        <FeaturedVideo />
        <AboutUs />
      </View>
    </SafeAreaView>
  );
}

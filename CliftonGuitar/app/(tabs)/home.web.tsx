import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  ImageBackground,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

// --- CONSTANTS ---

const HERO_SLIDES = [
  {
    id: "1",
    image: require("@/assets/images/bg_web/bg1.png"),
    title1: "Gorgeous",
    title2: "MuzikManila",
    title3: "Telecaster",
  },
  {
    id: "2",
    image: require("@/assets/images/bg_web/bg2.png"),
    title1: "Premium",
    title2: "Electric",
    title3: "Stratocaster",
  },
  {
    id: "3",
    image: require("@/assets/images/bg_web/bg3.png"),
    title1: "Classic",
    title2: "Acoustic",
    title3: "Series",
  },
];

// --- 1. CONFIG FOR NEW ARRIVALS (Smaller Cards) ---
const NEW_ARRIVAL_CARD_WIDTH = 450;
const NEW_ARRIVAL_GAP = 32;

const EXPLORE_CATEGORIES = [
  {
    id: "acoustic",
    name: "ACOUSTIC GUITAR",
    category: "Acoustic Guitar",
    bgColor: "#D4A574",
    source: require("@/assets/images/catalog_web/acoustic.png"),
  },
  {
    id: "electric",
    name: "ELECTRIC GUITAR",
    category: "Electric Guitar",
    bgColor: "#8B2635",
    source: require("@/assets/images/catalog_web/electric_guitar-removebg-preview.png"),
  },
  {
    id: "bass",
    name: "BASS",
    category: "Bass Guitar",
    bgColor: "#5B9A8B",
    source: require("@/assets/images/catalog_web/bass_guitar-removebg-preview.png"),
  },
  {
    id: "ukulele",
    name: "UKULELE",
    category: "Ukulele",
    bgColor: "#D4A574",
    source: require("@/assets/images/catalog_web/ukulele-removebg-preview.png"),
  },
  {
    id: "drums",
    name: "DRUMS",
    category: "Drums",
    bgColor: "#8B2635",
    source: require("@/assets/images/catalog_web/drums-removebg-preview.png"),
  },
  {
    id: "piano",
    name: "PIANO",
    category: "Piano",
    bgColor: "#374151",
    source: require("@/assets/images/catalog_web/piano-removebg-preview.png"),
  },
];

const EXPLORE_CARD_WIDTH = 260;
const EXPLORE_CARD_GAP = 20;

const FEATURED_VIDEOS = [
  {
    id: "1",
    thumbnail: "https://img.youtube.com/vi/UuQg0d8nJqY/maxresdefault.jpg",
    brand: "Clifton Guitars",
    url: "https://www.youtube.com/watch?v=UuQg0d8nJqY",
    title: "PUSH-PULL SINGLE COILS",
  },
  {
    id: "2",
    thumbnail: "https://img.youtube.com/vi/nUKCUwOQd_8/maxresdefault.jpg",
    brand: "Clifton Guitars",
    url: "https://www.youtube.com/watch?v=nUKCUwOQd_8",
    title: "OFFSET ERA BEGINS",
  },
  {
    id: "3",
    thumbnail: "https://img.youtube.com/vi/UuQg0d8nJqY/maxresdefault.jpg",
    brand: "Clifton Guitars",
    url: "https://www.youtube.com/watch?v=UuQg0d8nJqY",
    title: "STRATOCASTER DEMO",
  },
  {
    id: "4",
    thumbnail: "https://img.youtube.com/vi/nUKCUwOQd_8/maxresdefault.jpg",
    brand: "Clifton Guitars",
    url: "https://www.youtube.com/watch?v=nUKCUwOQd_8",
    title: "CUSTOM SHOP REVIEW",
  },
];

export default function HomeWebScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const [index, setIndex] = useState(0);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [loadingArrivals, setLoadingArrivals] = useState(true);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [hoveredIcon, setHoveredIcon] = useState<string | null>(null);

  const fetchNewArrivals = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*, inventory(stock_quantity)")
        .eq("is_active", true)
        .order("date_added", { ascending: false })
        .limit(3);
      if (error) throw error;
      setNewArrivals(data || []);
    } catch (err) {
      console.error("Error fetching new arrivals:", err);
    } finally {
      setLoadingArrivals(false);
    }
  }, []);

  useEffect(() => {
    fetchNewArrivals();
  }, [fetchNewArrivals]);

  const getItemLayout = (_: unknown, i: number) => ({
    length: width,
    offset: width * i,
    index: i,
  });

  // --- HELPER TO SCROLL TO SPECIFIC SLIDE ---
  const scrollToSlide = (newIndex: number) => {
    flatListRef.current?.scrollToOffset({
      offset: newIndex * width,
      animated: true,
    });
    setIndex(newIndex);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const nextIndex = (index + 1) % HERO_SLIDES.length;
      scrollToSlide(nextIndex); // Use helper here too
    }, 5000);
    return () => clearInterval(interval);
  }, [index, width]);

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* 1. HERO SLIDER */}
        <View style={{ width, height }}>
          <FlatList
            ref={flatListRef}
            data={HERO_SLIDES}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            getItemLayout={getItemLayout}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: false },
            )}
            // Update index when user swipes manually
            onMomentumScrollEnd={(ev) => {
              const newIndex = Math.round(
                ev.nativeEvent.contentOffset.x / width,
              );
              setIndex(newIndex);
            }}
            renderItem={({ item }) => (
              <ImageBackground
                source={item.image}
                resizeMode="cover"
                style={{ width, height }}
              >
                <View className="absolute inset-0 bg-black/40" />
                <View className="flex-1 justify-center px-24">
                  <Text className="text-white text-5xl font-light tracking-wide">
                    {item.title1}
                  </Text>
                  <Text className="text-white text-5xl font-light tracking-wide">
                    {item.title2}
                  </Text>
                  <Text className="text-white text-7xl font-bold mb-8 tracking-tighter">
                    {item.title3}
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push("/Client_side/products")}
                    activeOpacity={0.9}
                  >
                    <LinearGradient
                      colors={["#FF9500", "#E68600"]}
                      className="px-10 py-4 rounded-full self-start shadow-lg shadow-orange-500/30"
                    >
                      <Text className="text-white font-bold tracking-widest text-lg">
                        SHOP NOW
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </ImageBackground>
            )}
          />

          {/* --- HERO SLIDER INDICATOR (TOUCHABLE) --- */}
          <View className="absolute bottom-12 left-0 right-0 flex-row justify-center items-center gap-3">
            {HERO_SLIDES.map((_, i) => {
              const inputRange = [(i - 1) * width, i * width, (i + 1) * width];

              const widthAnim = scrollX.interpolate({
                inputRange,
                outputRange: [40, 80, 40],
                extrapolate: "clamp",
              });

              const colorAnim = scrollX.interpolate({
                inputRange,
                outputRange: ["#FFFFFF", "#FF9500", "#FFFFFF"],
                extrapolate: "clamp",
              });

              const opacityAnim = scrollX.interpolate({
                inputRange,
                outputRange: [0.5, 1, 0.5],
                extrapolate: "clamp",
              });

              return (
                <TouchableOpacity
                  key={i}
                  onPress={() => scrollToSlide(i)} // Make it clickable
                  activeOpacity={0.7}
                  // Increase hit slop for easier tapping
                  hitSlop={{ top: 10, bottom: 10, left: 5, right: 5 }}
                >
                  <Animated.View
                    style={{
                      height: 8,
                      width: widthAnim,
                      backgroundColor: colorAnim,
                      opacity: opacityAnim,
                      borderRadius: 4,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.8,
                      shadowRadius: 3,
                    }}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. NEW ARRIVALS (Adjusted Size) */}
        <View className="py-32 bg-[#1A1A1A]">
          <View className="px-12 mb-12 items-center">
            <Text className="text-white text-4xl font-bold tracking-[4px] text-center mb-4">
              NEW ARRIVALS
            </Text>
            <View className="h-1 w-24 bg-[#FF9500] rounded-full" />
          </View>

          {loadingArrivals ? (
            <ActivityIndicator size="large" color="#FF9500" />
          ) : (
            <FlatList
              data={newArrivals}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: "center",
                paddingHorizontal: 24,
                width: "100%",
              }}
              renderItem={({ item }) => {
                const stock = item.inventory?.[0]?.stock_quantity ?? 0;
                return (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() =>
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: { id: item.product_id },
                      })
                    }
                    className="bg-[#222] rounded-2xl overflow-hidden flex-row items-center border border-white/5 shadow-2xl"
                    style={{
                      width: NEW_ARRIVAL_CARD_WIDTH,
                      height: 280,
                      marginRight: NEW_ARRIVAL_GAP,
                    }}
                  >
                    <View className="w-[40%] h-full bg-[#2A2A2A] relative overflow-hidden justify-center items-center">
                      <View className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent" />
                      <Image
                        source={{
                          uri:
                            item.image_url || "https://via.placeholder.com/300",
                        }}
                        resizeMode="contain"
                        className="w-[130%] h-[130%] shadow-xl"
                        style={{
                          transform: [{ rotate: "-12deg" }, { translateX: -5 }],
                        }}
                      />
                    </View>
                    <View className="flex-1 p-6 justify-center h-full">
                      <View className="mb-auto">
                        <Text className="text-[#FF9500] font-bold tracking-widest text-[10px] mb-1">
                          NEW DROP
                        </Text>
                        <Text
                          className="text-white text-xl font-bold leading-tight mb-2"
                          numberOfLines={2}
                        >
                          {item.product_name}
                        </Text>
                        <Text
                          className="text-gray-400 text-xs leading-5"
                          numberOfLines={3}
                        >
                          {item.description}
                        </Text>
                      </View>
                      <View className="flex-row items-center justify-between mt-4">
                        <Text className="text-white text-lg font-bold">
                          ₱{item.price?.toLocaleString()}
                        </Text>
                        <View
                          className={`w-10 h-10 rounded-full justify-center items-center ${stock <= 0 ? "bg-gray-600" : "bg-[#FF9500]"}`}
                        >
                          <Ionicons
                            name="arrow-forward"
                            size={20}
                            color="white"
                          />
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>

        {/* 3. EXPLORE PRODUCTS */}
        <View className="py-32 px-12 items-center bg-[#121212]">
          <Text className="text-white text-3xl font-bold tracking-[4px] text-center mb-4">
            EXPLORE CATEGORIES
          </Text>
          <View className="h-1 w-24 bg-[#FF9500] self-center rounded-full mb-16" />

          <View className="flex-row flex-wrap justify-center gap-6">
            {EXPLORE_CATEGORIES.map((item) => {
              const isHovered = hoveredCategory === item.id;
              return (
                <Pressable
                  key={item.id}
                  onHoverIn={() => setHoveredCategory(item.id)}
                  onHoverOut={() => setHoveredCategory(null)}
                  onPress={() =>
                    router.push({
                      pathname: "/Client_side/products",
                      params: { category: item.category },
                    })
                  }
                  className="rounded-2xl overflow-hidden relative"
                  style={
                    {
                      width: EXPLORE_CARD_WIDTH,
                      height: 400,
                      backgroundColor: item.bgColor,
                      transform: [{ scale: isHovered ? 1.05 : 1 }],
                      transition: "transform 0.3s ease",
                    } as any
                  }
                >
                  <View className="flex-1 justify-center items-center p-4">
                    <Image
                      source={item.source}
                      className="w-full h-full"
                      resizeMode="contain"
                    />
                  </View>
                  <LinearGradient
                    colors={["transparent", "rgba(0,0,0,0.8)"]}
                    className="absolute bottom-0 left-0 right-0 h-32 justify-end p-6 items-center"
                  >
                    <Text className="text-white text-sm font-bold tracking-widest uppercase">
                      {item.name}
                    </Text>
                  </LinearGradient>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 4. FEATURED VIDEOS */}
        <View className="py-32 px-12 bg-[#1A1A1A]">
          <Text className="text-white text-3xl font-bold tracking-[4px] text-center mb-4">
            FEATURED VIDEOS
          </Text>
          <View className="h-1 w-24 bg-[#FF9500] self-center rounded-full mb-16" />

          <View className="flex-row flex-wrap justify-center gap-8">
            {FEATURED_VIDEOS.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.9}
                onPress={() => item.url && Linking.openURL(item.url)}
                className="bg-black rounded-xl overflow-hidden shadow-lg border border-white/5 relative group"
                style={{ width: 450, aspectRatio: 16 / 9 }}
              >
                <Image
                  source={{ uri: item.thumbnail }}
                  className="w-full h-full opacity-80"
                  resizeMode="cover"
                />
                <View className="absolute inset-0 bg-black/20 flex justify-center items-center">
                  <View className="w-16 h-16 rounded-full bg-[#FF9500]/90 justify-center items-center backdrop-blur-sm">
                    <Ionicons
                      name="play"
                      size={32}
                      color="white"
                      style={{ marginLeft: 4 }}
                    />
                  </View>
                </View>
                <LinearGradient
                  colors={["transparent", "rgba(0,0,0,0.9)"]}
                  className="absolute bottom-0 left-0 right-0 p-6"
                >
                  <Text className="text-white font-bold tracking-wider text-lg">
                    {item.title}
                  </Text>
                  <Text className="text-gray-400 text-xs mt-1">
                    {item.brand}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 5. MERGED FOOTER BLOCK */}
        <View className="bg-black border-t border-white/10 w-full pt-20 pb-10">
          <View className="max-w-7xl mx-auto px-8 w-full flex-row flex-wrap justify-between gap-16">
            {/* --- LEFT COLUMN: Brand & Story (Merged) --- */}
            <View className="flex-1 min-w-[300px] max-w-[600px]">
              {/* Brand Header */}
              <View className="flex-row items-center gap-4 mb-6">
                <View className="w-16 h-16 rounded-full border border-[#FF9500]/30 bg-white/5 justify-center items-center">
                  <Image
                    source={require("@/assets/images/cliftunes_logo.png")}
                    style={{ width: 36, height: 36 }}
                    resizeMode="contain"
                  />
                </View>
                <Text className="text-white text-3xl font-serif italic font-light tracking-wide">
                  Clifton Guitars
                </Text>
              </View>

              {/* Story Text */}
              <Text className="text-[#FF9500] font-bold tracking-widest text-xs mb-3 uppercase">
                Our Story
              </Text>
              <Text className="text-gray-400 text-sm leading-7 text-justify">
                Clifton Guitars was founded to craft sound that inspires the
                soul. We put more investments into our innovation and designs.
                We are the best at controlling and handling productions and
                quality services.
              </Text>
            </View>

            {/* --- RIGHT COLUMN: Connect (No Sitemap/Categories) --- */}
            <View className="min-w-[200px]">
              <Text className="text-white text-lg font-bold tracking-widest mb-6 uppercase">
                Connect With Us
              </Text>

              {/* Social Icons Row */}
              <View className="flex-row gap-4 mb-8">
                <Pressable
                  onPress={() => Linking.openURL("https://facebook.com")}
                  onHoverIn={() => setHoveredIcon("fb")}
                  onHoverOut={() => setHoveredIcon(null)}
                  className="w-10 h-10 bg-[#222] rounded-full justify-center items-center hover:bg-[#FF9500] transition-colors"
                >
                  <Ionicons name="logo-facebook" size={20} color="white" />
                </Pressable>

                <Pressable
                  onPress={() => Linking.openURL("https://instagram.com")}
                  onHoverIn={() => setHoveredIcon("ig")}
                  onHoverOut={() => setHoveredIcon(null)}
                  className="w-10 h-10 bg-[#222] rounded-full justify-center items-center hover:bg-[#FF9500] transition-colors"
                >
                  <Ionicons name="logo-instagram" size={20} color="white" />
                </Pressable>

                <Pressable
                  onPress={() =>
                    Linking.openURL("mailto:cliftonguitars@gmail.com")
                  }
                  onHoverIn={() => setHoveredIcon("mail")}
                  onHoverOut={() => setHoveredIcon(null)}
                  className="w-10 h-10 bg-[#222] rounded-full justify-center items-center hover:bg-[#FF9500] transition-colors"
                >
                  <Ionicons name="mail" size={20} color="white" />
                </Pressable>
              </View>

              {/* Contact Info */}
              <Text className="text-gray-400 text-sm mb-1">
                info@cliftonguitars.ph
              </Text>
              <Text className="text-gray-400 text-sm">+63 912 345 6789</Text>
            </View>
          </View>

          {/* --- BOTTOM BAR: Copyright --- */}
          <View className="max-w-7xl mx-auto px-8 w-full mt-16 pt-8 border-t border-white/5">
            <Text className="text-gray-600 text-xs text-center">
              © 2026 Clifton Guitars. All rights reserved.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

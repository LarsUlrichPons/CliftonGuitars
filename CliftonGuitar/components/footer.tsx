import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Image, Linking, Pressable, Text, View } from "react-native";

export default function WebFooter() {
  const [hoveredIcon, setHoveredIcon] = useState<string | null>(null);

  const SocialIcon = ({
    name,
    url,
    id,
  }: {
    name: any;
    url: string;
    id: string;
  }) => {
    const isHovered = hoveredIcon === id;

    return (
      <Pressable
        onPress={() => Linking.openURL(url)}
        onHoverIn={() => setHoveredIcon(id)}
        onHoverOut={() => setHoveredIcon(null)}
        style={{
          transform: [{ scale: isHovered ? 1.08 : 1 }],
          boxShadow: isHovered
            ? "0px 0px 25px rgba(255, 149, 0, 0.45)"
            : "0px 4px 10px rgba(0,0,0,0.4)",
        }}
        className="w-12 h-12 rounded-full overflow-hidden transition-all duration-300"
      >
        {isHovered ? (
          <LinearGradient
            colors={["#FFD700", "#FFB000", "#FF9500"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="flex-1 justify-center items-center"
          >
            <Ionicons name={name} size={22} color="#000" />
          </LinearGradient>
        ) : (
          <View className="flex-1 bg-[#141414] justify-center items-center">
            <Ionicons name={name} size={30} color="white" />
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View className="bg-black border-t border-white/10 w-full pt-24 pb-12">
      <View className="max-w-7xl mx-auto px-8 w-full flex-row flex-wrap justify-between gap-20">
        {/* LEFT SIDE */}
        <View className="flex-1 min-w-[300px] max-w-[600px]">
          <View className="flex-row items-center gap-5 mb-8">
            <View className="w-16 h-16 rounded-full border border-[#FF9500]/30 bg-white/5 justify-center items-center">
              <Image
                source={require("@/assets/images/cliftunes_logo.png")}
                style={{ width: 36, height: 36 }}
                resizeMode="contain"
              />
            </View>

            <Text className="text-white text-4xl font-serif italic font-light tracking-wide">
              Clifton Guitars
            </Text>
          </View>

          <Text className="text-[#FF9500] font-semibold tracking-[0.25em] text-xs mb-4 uppercase">
            Our Story
          </Text>

          <Text className="text-gray-400 text-sm leading-7 text-justify pr-6">
            Clifton Guitars was founded to craft sound that inspires the soul.
            We invest heavily in innovation, premium materials, and precision
            craftsmanship. Every instrument is designed to deliver exceptional
            tone, balance, and timeless character.
          </Text>
        </View>

        {/* RIGHT SIDE */}
        <View className="min-w-[240px]">
          <Text className="text-white text-lg font-semibold tracking-widest mb-8 uppercase">
            Connect With Us
          </Text>

          <View className="flex-row gap-5 mb-10">
            <SocialIcon
              id="fb"
              name="logo-facebook"
              url="https://www.facebook.com/CliftonGuitars"
            />

            <SocialIcon
              id="ig"
              name="logo-instagram"
              url="https://www.instagram.com/cliftonguitars/"
            />

            <SocialIcon
              id="mail"
              name="mail"
              url="mailto:cliftonguitars123@gmail.com "
            />
          </View>

          <Text className="text-gray-400 text-sm mb-2 tracking-wide">
            cliftonguitars123@gmail.com
          </Text>
          <Text className="text-gray-400 text-sm tracking-wide">
            +63 917 639 0843
          </Text>
        </View>
      </View>

      {/* COPYRIGHT */}
      <View className="max-w-7xl mx-auto px-8 w-full mt-20 pt-10 border-t border-white/5">
        <Text className="text-gray-600 text-xs text-center tracking-wider">
          © 2026 Clifton Guitars. All rights reserved.
        </Text>
      </View>
    </View>
  );
}

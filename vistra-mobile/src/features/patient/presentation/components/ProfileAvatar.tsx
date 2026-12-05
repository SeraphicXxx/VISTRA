import { useProfilePictureSource } from "@/features/patient/application/hooks/useProfilePicture";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";

interface ProfileAvatarProps {
  name: string;
  initialsStyle?: StyleProp<TextStyle>;
}

const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

/**
 * The patient's picture, filling its parent. Falls back to initials when no
 * picture exists (404), the image fails to load, or the token is unavailable.
 */
export function ProfileAvatar({ name, initialsStyle }: ProfileAvatarProps) {
  const picture = useProfilePictureSource();
  const [hasPicture, setHasPicture] = useState(true);

  // A new version means a new upload, so give a missing/broken image another try.
  useEffect(() => {
    setHasPicture(true);
  }, [picture.data?.version]);

  if (picture.data && hasPicture) {
    return (
      <Image
        source={{
          uri: `${picture.data.uri}?v=${picture.data.version}`,
          headers: picture.data.headers,
        }}
        style={styles.image}
        contentFit="cover"
        transition={200}
        onError={() => setHasPicture(false)}
      />
    );
  }

  return <Text style={initialsStyle}>{initialsOf(name)}</Text>;
}

const styles = StyleSheet.create({
  image: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
  },
});

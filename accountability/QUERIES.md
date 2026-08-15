1. ## Auth

- sign-in.tsx (sign-in page at the start)-> google-sign-in-button.tsx (GoogleSignInButton)

- **google-sign-in-button.tsx** ->

- What is WebBrowser.maybeCompleteAuthSession();?
- Diff b/w searchParams & hashParams && access_token & refresh_token
- !! operator?
- Diff b/w PKCE flow & implicit flow?
- supabase.auth.{getSession, setSession, exchangeCodeForSession} ?
- makeRedirectUri?
- Diff b/w redirectUrl & googleOauthUrl
- what calls should happen from backend? what data are getting exposed in the Frontend? Make an api to handle any request to supabase client

- **supabase.ts** ->
- meanings of createClient ,deleteItemAsync, getItemAsync, setItemAsync

**sign-out-button.tsx**-

- make an api call from backend to supabase client to call signOut fn in the same file which would contain api for entire signin flow mentioned in _@google-sign-in-button.tsx_ file

**\_layout.tsx**

- apply the lato font to the entire app with least number of lines of code
- SplashScreen?

**google-auth.tsx**-

- why searchParams= useLocalSearchParams() & why not const searchParams = new URLSearchParams(parsedUrl.search); like in _google-sign-in-button.tsx_? If no diff then use the extractParamsFromUrl() from _google-sign-in-button.tsx_ in _google-auth.tsx_

- Linking.useUrl() ?- deprecated -give alternative
- role of isMounted flag in the useEffect?

**use-auth-context.tsx**

- use of createContext & useContext ?how diff from zustand?
-

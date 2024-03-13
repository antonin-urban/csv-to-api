#!/bin/bash

# Check the number of arguments
if [ $# -ne 2 ]; then
    echo "Usage: $0 input.csv output.json"
    exit 1
fi

# Check if the CSV file exists
if [ ! -f "$1" ]; then
    echo "File $1 does not exist."
    exit 1
fi

# Convert the content of the CSV file to base64
base64_content=$(base64 < "$1")

# Prepare the output JSON file content
json_content="{\"base64\":\"$base64_content\"}"
echo "$json_content" > "$2"
echo "Conversion successful. Base64 content saved to $2 in JSON format."